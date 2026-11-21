import "server-only";
import { db } from "@/lib/db";
import { billCode } from "@/lib/codes";
import { billTotal, priceCart, PricingError, type CartLineInput } from "@/lib/pricing";
import { sourcesFor } from "@/lib/item-status";
import type { Prisma } from "@/generated/prisma/client";
import type { BillStatus, ItemStatus, PaymentMethod } from "@/generated/prisma/enums";
import { cache } from "react";

/**
 * Nghiệp vụ hóa đơn theo bàn. Mọi thao tác thay đổi một hóa đơn đều khóa dòng Bill
 * (SELECT ... FOR UPDATE) trước, nên thao tác của khách và của quán trên cùng hóa đơn
 * luôn chạy tuần tự — ví dụ khách xóa món và quán bấm "Đang làm" cùng lúc thì chỉ
 * một bên thành công.
 */

export class BillError extends Error {}

type Tx = Prisma.TransactionClient;
const UNCLOSED = ["OPEN", "CHECKOUT_REQUESTED"] as const;

type LockedBill = {
  id: string;
  code: string;
  status: BillStatus;
  restaurantId: string;
  tableId: string;
  total: number;
  paymentMethod: PaymentMethod | null;
};

/** Khóa + đọc hóa đơn trong 1 câu lệnh (đỡ 1 round trip so với khóa rồi mới đọc). */
async function lockBill(tx: Tx, billId: string): Promise<LockedBill> {
  const rows = await tx.$queryRaw<LockedBill[]>`
    SELECT id, code, status, "restaurantId", "tableId", total, "paymentMethod" FROM "Bill" WHERE id = ${billId} FOR UPDATE`;
  if (!rows[0]) throw new BillError("Không tìm thấy hóa đơn");
  return rows[0];
}

async function recomputeTotal(tx: Tx, billId: string) {
  const items = await tx.orderItem.findMany({
    where: { billId },
    select: { unitPrice: true, quantity: true, status: true },
  });
  const total = billTotal(items);
  await tx.bill.update({ where: { id: billId }, data: { total } });
  return total;
}

function isUniqueViolation(e: unknown) {
  return typeof e === "object" && e !== null && "code" in e && (e as { code: string }).code === "P2002";
}

/** Cache theo request: generateMetadata và page dùng chung 1 truy vấn. */
export const findTableByToken = cache(async (qrToken: string) => {
  return db.table.findUnique({ where: { qrToken }, include: { restaurant: true } });
});

async function requireOrderableTable(qrToken: string) {
  const table = await findTableByToken(qrToken);
  if (!table || !table.active) throw new BillError("Mã QR không hợp lệ hoặc bàn đã ngừng phục vụ");
  if (table.restaurant.status !== "ACTIVE") throw new BillError("Quán hiện không nhận đơn");
  return table;
}

// ───────────────────────────── Khách ─────────────────────────────

export async function addRound(input: {
  qrToken: string;
  lines: CartLineInput[];
  note?: string;
  customerId?: string | null;
  guestToken?: string | null;
}) {
  const table = await requireOrderableTable(input.qrToken);
  if (!table.restaurant.isOpen) throw new BillError("Quán đang tạm nghỉ, chưa nhận món");

  const ids = [...new Set(input.lines.map((l) => l.menuItemId))];
  const menuItems = await db.menuItem.findMany({
    where: { restaurantId: table.restaurantId, id: { in: ids } },
    include: { optionGroups: { include: { options: true } } },
  });
  let priced;
  try {
    priced = priceCart(menuItems, input.lines);
  } catch (e) {
    if (e instanceof PricingError) throw new BillError(e.message);
    throw e;
  }

  for (let attempt = 0; ; attempt++) {
    try {
      return await db.$transaction(async (tx) => {
        const existing =
          (await tx.bill.findFirst({
            where: { tableId: table.id, status: { in: [...UNCLOSED] } },
            select: { id: true },
          })) ??
          (await tx.bill.create({
            data: { code: billCode(), restaurantId: table.restaurantId, tableId: table.id },
            select: { id: true },
          }));
        const bill = await lockBill(tx, existing.id);
        if (bill.status !== "OPEN") {
          throw new BillError("Bàn đã yêu cầu tính tiền, không thể thêm món");
        }
        const billId = bill.id;
        const last = await tx.orderRound.aggregate({ where: { billId }, _max: { seq: true } });
        const round = await tx.orderRound.create({
          data: {
            billId,
            seq: (last._max.seq ?? 0) + 1,
            note: input.note?.trim().slice(0, 200) || null,
            customerId: input.customerId ?? null,
            guestToken: input.guestToken ?? null,
            items: {
              create: priced.map((p) => ({
                billId,
                menuItemId: p.menuItemId,
                nameSnapshot: p.name,
                unitPrice: p.unitPrice,
                quantity: p.quantity,
                note: p.note,
                selectedOptions: p.selectedOptions,
              })),
            },
          },
        });
        // Cộng dồn thay vì đọc lại toàn bộ món (bill đang bị khóa nên không lệch).
        const added = priced.reduce((s, p) => s + p.unitPrice * p.quantity, 0);
        const { total } = await tx.bill.update({
          where: { id: billId },
          data: { total: { increment: added } },
          select: { total: true },
        });
        return {
          billId,
          billCode: bill.code,
          seq: round.seq,
          roundId: round.id,
          total,
          restaurantId: table.restaurantId,
          tableId: table.id,
          tableName: table.name,
        };
      });
    } catch (e) {
      // Hai người cùng bàn bấm "Thêm món" đúng lúc bàn đang trống → chỉ 1 bill được tạo
      // (partial unique index), bên còn lại thử lại và gộp vào bill đó.
      if (isUniqueViolation(e) && attempt < 3) continue;
      throw e;
    }
  }
}

export async function removeItemByCustomer(input: { qrToken: string; itemId: string }) {
  return db.$transaction(async (tx) => {
    const item = await tx.orderItem.findFirst({
      where: { id: input.itemId, bill: { table: { qrToken: input.qrToken } } },
      include: { bill: { include: { table: true } } },
    });
    if (!item) throw new BillError("Không tìm thấy món");
    const bill = await lockBill(tx, item.billId);
    if (bill.status !== "OPEN") throw new BillError("Hóa đơn đã chốt tính tiền, không thể xóa món");

    const res = await tx.orderItem.updateMany({
      where: { id: item.id, status: "PENDING" },
      data: { status: "CANCELLED", cancelledBy: "CUSTOMER", statusChangedAt: new Date() },
    });
    if (res.count === 0) throw new BillError("Quán đã bắt đầu làm món này, không thể xóa");
    await tx.bill.update({ where: { id: bill.id }, data: { total: { decrement: item.unitPrice * item.quantity } } });
    return { restaurantId: bill.restaurantId, tableId: bill.tableId, tableName: item.bill.table.name };
  });
}

/** Kiểm tra cách trả: tiền mặt phải kèm số tiền khách đưa ≥ tổng; chuyển khoản cần quán đã cài tài khoản. */
async function paymentData(
  tx: Tx,
  bill: { restaurantId: string; total: number },
  method: PaymentMethod,
  cashTendered: number | null | undefined,
) {
  if (method === "CASH") {
    if (cashTendered == null) throw new BillError("Nhập số tiền bạn đưa quán");
    if (cashTendered < bill.total) throw new BillError("Số tiền đưa quán chưa đủ tổng hóa đơn");
    return { paymentMethod: method, cashTendered };
  }
  const r = await tx.restaurant.findUnique({ where: { id: bill.restaurantId }, select: { bankBin: true, bankAccountNo: true } });
  if (!r?.bankBin || !r.bankAccountNo) throw new BillError("Quán chưa cài đặt tài khoản nhận chuyển khoản");
  return { paymentMethod: method, cashTendered: null };
}

export async function requestCheckout(input: { qrToken: string; method: PaymentMethod; cashTendered?: number | null }) {
  return db.$transaction(async (tx) => {
    const found = await tx.bill.findFirst({
      where: { table: { qrToken: input.qrToken }, status: { in: [...UNCLOSED] } },
      include: { table: true },
    });
    if (!found) throw new BillError("Bàn chưa gọi món nào");
    const bill = await lockBill(tx, found.id);
    if (bill.status === "CHECKOUT_REQUESTED") {
      return { restaurantId: bill.restaurantId, tableId: bill.tableId, tableName: found.table.name, already: true as const };
    }
    if (bill.status !== "OPEN") throw new BillError("Hóa đơn đã đóng");
    const active = await tx.orderItem.count({ where: { billId: bill.id, status: { not: "CANCELLED" } } });
    if (active === 0) throw new BillError("Hóa đơn chưa có món nào để tính tiền");
    const pay = await paymentData(tx, bill, input.method, input.cashTendered);
    await tx.bill.update({
      where: { id: bill.id },
      data: { status: "CHECKOUT_REQUESTED", checkoutAt: new Date(), ...pay },
    });
    return {
      restaurantId: bill.restaurantId,
      tableId: bill.tableId,
      tableName: found.table.name,
      already: false as const,
      billId: bill.id,
      total: bill.total,
      method: input.method,
    };
  });
}

export async function choosePaymentMethod(input: { qrToken: string; method: PaymentMethod; cashTendered?: number | null }) {
  return db.$transaction(async (tx) => {
    const found = await tx.bill.findFirst({
      where: { table: { qrToken: input.qrToken }, status: "CHECKOUT_REQUESTED" },
      include: { table: true },
    });
    if (!found) throw new BillError("Hãy bấm Tính tiền trước");
    const bill = await lockBill(tx, found.id);
    if (bill.status !== "CHECKOUT_REQUESTED") throw new BillError("Hóa đơn đã đóng");
    const pay = await paymentData(tx, bill, input.method, input.cashTendered);
    await tx.bill.update({ where: { id: bill.id }, data: pay });
    return { restaurantId: bill.restaurantId, tableId: bill.tableId, tableName: found.table.name };
  });
}

// ───────────────────────────── Chủ quán ─────────────────────────────

export async function ownerSetItemStatus(input: { restaurantId: string; itemIds: string[]; to: ItemStatus }) {
  if (input.itemIds.length === 0) return { updated: 0, tableIds: [] as string[] };
  const from = sourcesFor(input.to, "OWNER");
  if (from.length === 0) throw new BillError("Trạng thái không hợp lệ");

  const items = await db.orderItem.findMany({
    where: { id: { in: input.itemIds }, bill: { restaurantId: input.restaurantId } },
    select: { id: true, billId: true },
  });
  const byBill = new Map<string, string[]>();
  for (const it of items) byBill.set(it.billId, [...(byBill.get(it.billId) ?? []), it.id]);

  let updated = 0;
  const tableIds: string[] = [];
  for (const [billId, ids] of byBill) {
    await db.$transaction(async (tx) => {
      const bill = await lockBill(tx, billId);
      if (bill.status === "PAID" || bill.status === "CANCELLED") return;
      const res = await tx.orderItem.updateMany({
        where: { id: { in: ids }, status: { in: from } },
        data: {
          status: input.to,
          statusChangedAt: new Date(),
          ...(input.to === "CANCELLED" ? { cancelledBy: "OWNER" as const } : {}),
        },
      });
      updated += res.count;
      if (res.count > 0) {
        tableIds.push(bill.tableId);
        if (input.to === "CANCELLED") await recomputeTotal(tx, billId);
      }
    });
  }
  return { updated, tableIds };
}

/**
 * Quán xác nhận đã thu tiền. `method` = null → dùng cách trả khách đã chọn khi Tính tiền;
 * quán chỉ truyền method khi khách chưa chọn hoặc đổi ý lúc trả.
 */
export async function ownerConfirmPaid(input: { restaurantId: string; billId: string; method?: PaymentMethod | null }) {
  return db.$transaction(async (tx) => {
    const found = await tx.bill.findFirst({ where: { id: input.billId, restaurantId: input.restaurantId } });
    if (!found) throw new BillError("Không tìm thấy hóa đơn");
    const bill = await lockBill(tx, found.id);
    if (bill.status !== "OPEN" && bill.status !== "CHECKOUT_REQUESTED") throw new BillError("Hóa đơn đã đóng");
    const total = await recomputeTotal(tx, bill.id);
    const method = input.method ?? bill.paymentMethod;
    if (total > 0 && !method) throw new BillError("Chọn khách trả bằng tiền mặt hay chuyển khoản");
    await tx.bill.update({
      where: { id: bill.id },
      data:
        total === 0
          ? { status: "CANCELLED", paidAt: new Date() }
          : {
              status: "PAID",
              paidAt: new Date(),
              paymentMethod: method,
              // Quán đổi sang chuyển khoản → số tiền mặt khách định đưa không còn đúng.
              ...(method !== "CASH" ? { cashTendered: null } : {}),
            },
    });
    return { tableId: bill.tableId, total };
  });
}

export async function ownerReopenBill(input: { restaurantId: string; billId: string }) {
  return db.$transaction(async (tx) => {
    const found = await tx.bill.findFirst({ where: { id: input.billId, restaurantId: input.restaurantId } });
    if (!found) throw new BillError("Không tìm thấy hóa đơn");
    const bill = await lockBill(tx, found.id);
    if (bill.status !== "CHECKOUT_REQUESTED") throw new BillError("Chỉ mở lại được hóa đơn đang chờ tính tiền");
    await tx.bill.update({ where: { id: bill.id }, data: { status: "OPEN", checkoutAt: null, paymentMethod: null, cashTendered: null } });
    return { tableId: bill.tableId };
  });
}

// ───────────────────────────── Truy vấn ─────────────────────────────

const billInclude = {
  rounds: {
    orderBy: { seq: "asc" },
    include: { items: { orderBy: { createdAt: "asc" } } },
  },
} satisfies Prisma.BillInclude;

/**
 * Hóa đơn đang mở của bàn (OPEN hoặc CHECKOUT_REQUESTED) — mọi người cùng bàn dùng chung.
 * Bàn ĐANG TRỐNG (hóa đơn đã thanh toán/đóng) → null: ai quét QR cũng thấy bàn trống.
 */
export async function getTableBill(tableId: string) {
  return db.bill.findFirst({
    where: { tableId, status: { in: [...UNCLOSED] } },
    orderBy: { openedAt: "desc" },
    include: billInclude,
  });
}

export type TableBill = NonNullable<Awaited<ReturnType<typeof getTableBill>>>;

export async function getKitchenItems(restaurantId: string) {
  const since = new Date(Date.now() - 2 * 60 * 60 * 1000);
  return db.orderItem.findMany({
    where: {
      bill: { restaurantId, status: { in: [...UNCLOSED] } },
      OR: [{ status: { in: ["PENDING", "PREPARING"] } }, { status: "DONE", statusChangedAt: { gte: since } }],
    },
    orderBy: { createdAt: "asc" },
    include: {
      round: { select: { seq: true, note: true } },
      bill: { select: { id: true, table: { select: { name: true } } } },
    },
  });
}

export type KitchenItem = Awaited<ReturnType<typeof getKitchenItems>>[number];

/** Số món đang "Chờ xác nhận" của quán (hiện trên mục Bếp). Đếm theo dòng món, khớp với cột Chờ xác nhận ở màn hình bếp. */
export async function countPendingItems(restaurantId: string) {
  return db.orderItem.count({
    where: { status: "PENDING", bill: { restaurantId, status: { in: [...UNCLOSED] } } },
  });
}

/** Số bàn đang "Chờ tính tiền" (hiện trên mục Bàn). Mỗi bàn chỉ có tối đa 1 bill chưa đóng nên đếm bill = đếm bàn. */
export async function countCheckoutRequests(restaurantId: string) {
  return db.bill.count({ where: { restaurantId, status: "CHECKOUT_REQUESTED" } });
}

export async function getTablesBoard(restaurantId: string) {
  return db.table.findMany({
    where: { restaurantId, active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      bills: {
        where: { status: { in: [...UNCLOSED] } },
        include: { items: { select: { status: true } } },
      },
    },
  });
}

export async function getBillForOwner(restaurantId: string, billId: string) {
  return db.bill.findFirst({
    where: { id: billId, restaurantId },
    include: { ...billInclude, table: true },
  });
}
