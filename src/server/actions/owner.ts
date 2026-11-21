"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireActiveOwner, requireOwner } from "@/lib/auth";
import { secureToken } from "@/lib/codes";
import { publish, topics } from "@/lib/realtime";
import { saveImage } from "@/lib/storage";
import { BANKS } from "@/lib/vietqr";
import { ownerConfirmPaid, ownerReopenBill, ownerSetItemStatus } from "@/server/bill-service";
import { run, UserFacingError } from "@/server/actions/result";

const id = z.string().min(1).max(40);

// ───────────── Món & hóa đơn ─────────────

export async function setItemStatusAction(itemIds: string[], to: "PREPARING" | "DONE" | "CANCELLED") {
  return run(async () => {
    const parsed = z.object({ itemIds: z.array(id).min(1).max(100), to: z.enum(["PREPARING", "DONE", "CANCELLED"]) }).safeParse({ itemIds, to });
    if (!parsed.success) throw new UserFacingError("Yêu cầu không hợp lệ");
    const { restaurant } = await requireActiveOwner();
    const res = await ownerSetItemStatus({ restaurantId: restaurant.id, itemIds: parsed.data.itemIds, to: parsed.data.to });
    if (res.updated === 0) throw new UserFacingError("Món đã được cập nhật trước đó (có thể khách vừa xóa)");
    await publish([
      { topic: topics.restaurant(restaurant.id), type: "item_status" },
      ...[...new Set(res.tableIds)].map((t) => ({ topic: topics.table(t), type: "item_status" as const })),
    ]);
    return { updated: res.updated };
  });
}

/** `method` = null → dùng cách trả khách đã chọn. */
export async function confirmPaidAction(billId: string, method: "CASH" | "VIETQR" | null) {
  return run(async () => {
    if (!id.safeParse(billId).success || (method !== null && method !== "CASH" && method !== "VIETQR")) {
      throw new UserFacingError("Yêu cầu không hợp lệ");
    }
    const { restaurant } = await requireActiveOwner();
    const res = await ownerConfirmPaid({ restaurantId: restaurant.id, billId, method });
    await publish([
      { topic: topics.restaurant(restaurant.id), type: "bill_paid" },
      { topic: topics.table(res.tableId), type: "bill_paid" },
    ]);
    return { total: res.total };
  });
}

export async function reopenBillAction(billId: string) {
  return run(async () => {
    if (!id.safeParse(billId).success) throw new UserFacingError("Yêu cầu không hợp lệ");
    const { restaurant } = await requireActiveOwner();
    const res = await ownerReopenBill({ restaurantId: restaurant.id, billId });
    await publish([
      { topic: topics.restaurant(restaurant.id), type: "bill_reopened" },
      { topic: topics.table(res.tableId), type: "bill_reopened" },
    ]);
    return undefined;
  });
}

// ───────────── Quán ─────────────

export async function toggleOpenAction() {
  return run(async () => {
    const { restaurant } = await requireOwner();
    const updated = await db.restaurant.update({ where: { id: restaurant.id }, data: { isOpen: !restaurant.isOpen } });
    revalidatePath("/owner", "layout");
    return { isOpen: updated.isOpen };
  });
}

export type SettingsState = { ok?: boolean; error?: string } | undefined;

export async function updateSettingsAction(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const res = await run(async () => {
    const { restaurant } = await requireOwner();
    const parsed = z
      .object({
        name: z.string().trim().min(2, "Tên quán quá ngắn").max(80),
        address: z.string().trim().max(200),
        phone: z.string().trim().max(20),
        bankBin: z.string().refine((v) => v === "" || BANKS.some((b) => b.bin === v), "Ngân hàng không hợp lệ"),
        bankAccountNo: z.string().trim().regex(/^[0-9A-Za-z]{0,19}$/, "Số tài khoản chỉ gồm chữ và số"),
        bankAccountName: z.string().trim().max(60),
      })
      .safeParse(Object.fromEntries(["name", "address", "phone", "bankBin", "bankAccountNo", "bankAccountName"].map((k) => [k, String(formData.get(k) ?? "")])));
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0].message);
    const d = parsed.data;
    if ((d.bankBin === "") !== (d.bankAccountNo === "")) throw new UserFacingError("Cần chọn ngân hàng và nhập số tài khoản cùng lúc");

    const logo = formData.get("logo");
    const logoUrl = logo instanceof File && logo.size > 0 ? await saveImage(logo) : undefined;

    await db.restaurant.update({
      where: { id: restaurant.id },
      data: {
        name: d.name,
        address: d.address || null,
        phone: d.phone || null,
        bankBin: d.bankBin || null,
        bankAccountNo: d.bankAccountNo || null,
        bankAccountName: d.bankAccountName.toUpperCase() || null,
        ...(logoUrl ? { logoUrl } : {}),
      },
    });
    revalidatePath("/owner", "layout");
  });
  return res.ok ? { ok: true } : { error: res.error };
}

// ───────────── Menu ─────────────

export async function saveCategoryAction(name: string, categoryId?: string) {
  return run(async () => {
    const { restaurant } = await requireOwner();
    const clean = z.string().trim().min(1, "Nhập tên danh mục").max(40).safeParse(name);
    if (!clean.success) throw new UserFacingError(clean.error.issues[0].message);
    if (categoryId) {
      const r = await db.category.updateMany({ where: { id: categoryId, restaurantId: restaurant.id }, data: { name: clean.data } });
      if (r.count === 0) throw new UserFacingError("Không tìm thấy danh mục");
    } else {
      const max = await db.category.aggregate({ where: { restaurantId: restaurant.id }, _max: { sortOrder: true } });
      await db.category.create({ data: { restaurantId: restaurant.id, name: clean.data, sortOrder: (max._max.sortOrder ?? -1) + 1 } });
    }
    revalidatePath("/owner/menu");
    return undefined;
  });
}

export async function deleteCategoryAction(categoryId: string) {
  return run(async () => {
    const { restaurant } = await requireOwner();
    // Món trong danh mục bị xóa sẽ chuyển sang "Món khác" (categoryId = null).
    const r = await db.category.deleteMany({ where: { id: categoryId, restaurantId: restaurant.id } });
    if (r.count === 0) throw new UserFacingError("Không tìm thấy danh mục");
    revalidatePath("/owner/menu");
    return undefined;
  });
}

const groupsSchema = z
  .array(
    z.object({
      name: z.string().trim().min(1, "Nhóm tùy chọn cần tên").max(40),
      minSelect: z.number().int().min(0).max(10),
      maxSelect: z.number().int().min(1).max(10),
      options: z
        .array(z.object({ name: z.string().trim().min(1, "Tùy chọn cần tên").max(40), priceDelta: z.number().int().min(0).max(10_000_000) }))
        .min(1, "Mỗi nhóm cần ít nhất 1 tùy chọn")
        .max(20),
    }),
  )
  .max(8)
  .superRefine((groups, ctx) => {
    groups.forEach((g, i) => {
      if (g.minSelect > g.maxSelect) ctx.addIssue({ code: "custom", message: `${g.name}: số chọn tối thiểu lớn hơn tối đa`, path: [i] });
      if (g.maxSelect > g.options.length) ctx.addIssue({ code: "custom", message: `${g.name}: chọn tối đa vượt số tùy chọn`, path: [i] });
    });
  });

export async function saveMenuItemAction(formData: FormData) {
  return run(async () => {
    const { restaurant } = await requireOwner();
    const parsed = z
      .object({
        id: z.string().max(40).optional(),
        name: z.string().trim().min(1, "Nhập tên món").max(80),
        description: z.string().trim().max(300),
        price: z.coerce.number().int("Giá phải là số nguyên").min(0, "Giá không hợp lệ").max(100_000_000),
        categoryId: z.string().max(40),
        available: z.enum(["true", "false"]),
      })
      .safeParse({
        id: formData.get("id") || undefined,
        name: formData.get("name"),
        description: formData.get("description") ?? "",
        price: formData.get("price"),
        categoryId: formData.get("categoryId") ?? "",
        available: formData.get("available") ?? "true",
      });
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0].message);

    let groupsRaw: unknown;
    try {
      groupsRaw = JSON.parse(String(formData.get("optionGroups") ?? "[]"));
    } catch {
      throw new UserFacingError("Tùy chọn không hợp lệ");
    }
    const groups = groupsSchema.safeParse(groupsRaw);
    if (!groups.success) throw new UserFacingError(groups.error.issues[0].message);

    const d = parsed.data;
    if (d.categoryId) {
      const cat = await db.category.findFirst({ where: { id: d.categoryId, restaurantId: restaurant.id } });
      if (!cat) throw new UserFacingError("Danh mục không hợp lệ");
    }
    const image = formData.get("image");
    const imageUrl = image instanceof File && image.size > 0 ? await saveImage(image) : undefined;

    const optionGroups = {
      create: groups.data.map((g, gi) => ({
        name: g.name,
        minSelect: g.minSelect,
        maxSelect: g.maxSelect,
        sortOrder: gi,
        options: { create: g.options.map((o, oi) => ({ name: o.name, priceDelta: o.priceDelta, sortOrder: oi })) },
      })),
    };
    const data = {
      name: d.name,
      description: d.description || null,
      price: d.price,
      categoryId: d.categoryId || null,
      available: d.available === "true",
      ...(imageUrl ? { imageUrl } : {}),
    };

    if (d.id) {
      const existing = await db.menuItem.findFirst({ where: { id: d.id, restaurantId: restaurant.id } });
      if (!existing) throw new UserFacingError("Không tìm thấy món");
      await db.$transaction([
        db.optionGroup.deleteMany({ where: { menuItemId: d.id } }),
        db.menuItem.update({ where: { id: d.id }, data: { ...data, optionGroups } }),
      ]);
    } else {
      await db.menuItem.create({ data: { ...data, restaurantId: restaurant.id, optionGroups } });
    }
    revalidatePath("/owner/menu");
    return undefined;
  });
}

export async function toggleItemAvailableAction(itemId: string) {
  return run(async () => {
    const { restaurant } = await requireOwner();
    const item = await db.menuItem.findFirst({ where: { id: itemId, restaurantId: restaurant.id } });
    if (!item) throw new UserFacingError("Không tìm thấy món");
    await db.menuItem.update({ where: { id: item.id }, data: { available: !item.available } });
    revalidatePath("/owner/menu");
    return { available: !item.available };
  });
}

export async function deleteMenuItemAction(itemId: string) {
  return run(async () => {
    const { restaurant } = await requireOwner();
    // Hóa đơn cũ giữ snapshot tên/giá nên xóa món không ảnh hưởng lịch sử.
    const r = await db.menuItem.deleteMany({ where: { id: itemId, restaurantId: restaurant.id } });
    if (r.count === 0) throw new UserFacingError("Không tìm thấy món");
    revalidatePath("/owner/menu");
    return undefined;
  });
}

// ───────────── Bàn & QR ─────────────

const tableName = z.string().trim().min(1, "Nhập tên bàn").max(30);

export async function createTableAction(name: string) {
  return run(async () => {
    const { restaurant } = await requireOwner();
    const n = tableName.safeParse(name);
    if (!n.success) throw new UserFacingError(n.error.issues[0].message);
    const count = await db.table.count({ where: { restaurantId: restaurant.id } });
    if (count >= 200) throw new UserFacingError("Tối đa 200 bàn");
    await db.table.create({ data: { restaurantId: restaurant.id, name: n.data, qrToken: secureToken(), sortOrder: count + 1 } });
    revalidatePath("/owner/qr");
    return undefined;
  });
}

export async function renameTableAction(tableId: string, name: string) {
  return run(async () => {
    const { restaurant } = await requireOwner();
    const n = tableName.safeParse(name);
    if (!n.success) throw new UserFacingError(n.error.issues[0].message);
    const r = await db.table.updateMany({ where: { id: tableId, restaurantId: restaurant.id }, data: { name: n.data } });
    if (r.count === 0) throw new UserFacingError("Không tìm thấy bàn");
    revalidatePath("/owner/qr");
    return undefined;
  });
}

/** Tạo QR mới cho bàn — QR cũ (nếu bị chụp lại, bị lộ) lập tức hết hiệu lực. */
export async function regenerateQrAction(tableId: string) {
  return run(async () => {
    const { restaurant } = await requireOwner();
    const r = await db.table.updateMany({ where: { id: tableId, restaurantId: restaurant.id }, data: { qrToken: secureToken() } });
    if (r.count === 0) throw new UserFacingError("Không tìm thấy bàn");
    revalidatePath("/owner/qr");
    return undefined;
  });
}

export async function toggleTableActiveAction(tableId: string) {
  return run(async () => {
    const { restaurant } = await requireOwner();
    const t = await db.table.findFirst({ where: { id: tableId, restaurantId: restaurant.id } });
    if (!t) throw new UserFacingError("Không tìm thấy bàn");
    await db.table.update({ where: { id: t.id }, data: { active: !t.active } });
    revalidatePath("/owner/qr");
    return undefined;
  });
}
