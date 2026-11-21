import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  addRound,
  BillError,
  getTableBill,
  getTablesBoard,
  ownerConfirmPaid,
  ownerReopenBill,
  ownerSetItemStatus,
  removeItemByCustomer,
  choosePaymentMethod,
  requestCheckout,
} from "./bill-service";
import { tableStatusOf } from "@/lib/table-status";

/**
 * Test tích hợp trên Postgres thật (database quanan_test).
 * Kiểm tra các quy tắc nghiệp vụ quan trọng: hóa đơn theo bàn, trạng thái món, tranh chấp đồng thời.
 */

let ctx: Awaited<ReturnType<typeof fixture>>;

async function fixture() {
  const owner = await db.user.create({ data: { name: "Chủ A", email: "a@t.test", passwordHash: "x", role: "OWNER" } });
  const r = await db.restaurant.create({ data: { ownerId: owner.id, name: "Quán A", slug: "quan-a", status: "ACTIVE" } });
  const table = await db.table.create({ data: { restaurantId: r.id, name: "Bàn 1", qrToken: "tok-a-1" } });
  const tea = await db.menuItem.create({
    data: {
      restaurantId: r.id,
      name: "Trà sữa",
      price: 30000,
      optionGroups: {
        create: [
          {
            name: "Size",
            minSelect: 1,
            maxSelect: 1,
            options: { create: [{ name: "M", priceDelta: 0 }, { name: "L", priceDelta: 5000 }] },
          },
        ],
      },
    },
    include: { optionGroups: { include: { options: true } } },
  });
  const fries = await db.menuItem.create({ data: { restaurantId: r.id, name: "Khoai tây", price: 25000 } });
  const sizeL = tea.optionGroups[0].options.find((o) => o.name === "L")!.id;

  // Quán thứ 2 để kiểm tra cách ly dữ liệu giữa các quán
  const ownerB = await db.user.create({ data: { name: "Chủ B", email: "b@t.test", passwordHash: "x", role: "OWNER" } });
  const rB = await db.restaurant.create({ data: { ownerId: ownerB.id, name: "Quán B", slug: "quan-b", status: "ACTIVE" } });

  return { r, rB, table, tea, fries, sizeL, qr: table.qrToken };
}

const order = (lines: { menuItemId: string; quantity: number; optionIds?: string[] }[]) =>
  addRound({ qrToken: ctx.qr, lines: lines.map((l) => ({ optionIds: [], ...l })) });

const items = (billId: string) => db.orderItem.findMany({ where: { billId }, orderBy: { createdAt: "asc" } });

beforeEach(async () => {
  await db.$executeRawUnsafe(
    `TRUNCATE "OrderItem","OrderRound","Bill","Option","OptionGroup","MenuItem","Category","Table","Restaurant","User" CASCADE`,
  );
  ctx = await fixture();
});

afterAll(async () => {
  await db.$disconnect();
});

describe("Thêm món", () => {
  it("2 lần Thêm món cộng dồn vào cùng 1 hóa đơn, đợt 1 và 2", async () => {
    const a = await order([{ menuItemId: ctx.tea.id, quantity: 2, optionIds: [ctx.sizeL] }]);
    const b = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    expect(b.billId).toBe(a.billId);
    expect([a.seq, b.seq]).toEqual([1, 2]);
    expect(b.total).toBe(2 * 35000 + 25000);
    const bill = await db.bill.findUniqueOrThrow({ where: { id: a.billId } });
    expect(bill.total).toBe(95000);
  });

  it("giá luôn lấy từ DB (khách không gửi giá)", async () => {
    await db.menuItem.update({ where: { id: ctx.fries.id }, data: { price: 99000 } });
    const r = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    expect(r.total).toBe(99000);
  });

  it("từ chối món của quán khác và option giả", async () => {
    const other = await db.menuItem.create({ data: { restaurantId: ctx.rB.id, name: "Món quán B", price: 1000 } });
    await expect(order([{ menuItemId: other.id, quantity: 1 }])).rejects.toThrow(BillError);
    await expect(order([{ menuItemId: ctx.tea.id, quantity: 1, optionIds: ["fake"] }])).rejects.toThrow(/không hợp lệ/);
  });

  it("nhiều người cùng bàn bấm Thêm món đồng thời lúc bàn trống → chỉ 1 hóa đơn", async () => {
    const results = await Promise.all(Array.from({ length: 5 }, () => order([{ menuItemId: ctx.fries.id, quantity: 1 }])));
    expect(new Set(results.map((r) => r.billId)).size).toBe(1);
    expect(results.map((r) => r.seq).sort()).toEqual([1, 2, 3, 4, 5]);
    expect(await db.bill.count()).toBe(1);
  });

  it("quán tạm nghỉ thì không nhận món", async () => {
    await db.restaurant.update({ where: { id: ctx.r.id }, data: { isOpen: false } });
    await expect(order([{ menuItemId: ctx.fries.id, quantity: 1 }])).rejects.toThrow(/tạm nghỉ/);
  });
});

describe("Xóa món & trạng thái món", () => {
  it("khách xóa món Chờ xác nhận → Đã hủy, tổng tiền giảm", async () => {
    const a = await order([
      { menuItemId: ctx.tea.id, quantity: 1, optionIds: [ctx.sizeL] },
      { menuItemId: ctx.fries.id, quantity: 1 },
    ]);
    const fries = (await items(a.billId)).find((i) => i.menuItemId === ctx.fries.id)!;
    await removeItemByCustomer({ qrToken: ctx.qr, itemId: fries.id });
    const after = await db.orderItem.findUniqueOrThrow({ where: { id: fries.id } });
    expect(after.status).toBe("CANCELLED");
    expect(after.cancelledBy).toBe("CUSTOMER");
    expect((await db.bill.findUniqueOrThrow({ where: { id: a.billId } })).total).toBe(35000);
  });

  it("món Đang làm / Đã xong thì khách không xóa được", async () => {
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    const [it1] = await items(a.billId);
    await ownerSetItemStatus({ restaurantId: ctx.r.id, itemIds: [it1.id], to: "PREPARING" });
    await expect(removeItemByCustomer({ qrToken: ctx.qr, itemId: it1.id })).rejects.toThrow(/đã bắt đầu làm/);
    await ownerSetItemStatus({ restaurantId: ctx.r.id, itemIds: [it1.id], to: "DONE" });
    await expect(removeItemByCustomer({ qrToken: ctx.qr, itemId: it1.id })).rejects.toThrow(BillError);
  });

  it("trạng thái chỉ đi tiến: không nhảy Chờ xác nhận → Đã xong, không lặp lại", async () => {
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    const [it1] = await items(a.billId);
    expect((await ownerSetItemStatus({ restaurantId: ctx.r.id, itemIds: [it1.id], to: "DONE" })).updated).toBe(0);
    await ownerSetItemStatus({ restaurantId: ctx.r.id, itemIds: [it1.id], to: "PREPARING" });
    expect((await ownerSetItemStatus({ restaurantId: ctx.r.id, itemIds: [it1.id], to: "PREPARING" })).updated).toBe(0);
  });

  it("khách xóa và quán bấm Đang làm cùng lúc → chỉ 1 bên thắng", async () => {
    for (let i = 0; i < 10; i++) {
      const a = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
      const all = await items(a.billId);
      const target = all[all.length - 1];
      const [removed, started] = await Promise.allSettled([
        removeItemByCustomer({ qrToken: ctx.qr, itemId: target.id }),
        ownerSetItemStatus({ restaurantId: ctx.r.id, itemIds: [target.id], to: "PREPARING" }),
      ]);
      const final = await db.orderItem.findUniqueOrThrow({ where: { id: target.id } });
      const ownerUpdated = started.status === "fulfilled" ? started.value.updated : 0;
      if (final.status === "CANCELLED") {
        expect(removed.status).toBe("fulfilled");
        expect(ownerUpdated).toBe(0);
      } else {
        expect(final.status).toBe("PREPARING");
        expect(removed.status).toBe("rejected");
        expect(ownerUpdated).toBe(1);
      }
    }
  });

  it("quán khác không đổi được trạng thái món / không đóng được hóa đơn của quán này", async () => {
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    const [it1] = await items(a.billId);
    const res = await ownerSetItemStatus({ restaurantId: ctx.rB.id, itemIds: [it1.id], to: "CANCELLED" });
    expect(res.updated).toBe(0);
    expect((await db.orderItem.findUniqueOrThrow({ where: { id: it1.id } })).status).toBe("PENDING");
    await expect(ownerConfirmPaid({ restaurantId: ctx.rB.id, billId: a.billId, method: "CASH" })).rejects.toThrow(/Không tìm thấy/);
  });
});

describe("Tính tiền", () => {
  it("sau khi Tính tiền: không thêm, không xóa món được nữa", async () => {
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 2 }]);
    const [it1] = await items(a.billId);
    await requestCheckout({ qrToken: ctx.qr, method: "CASH", cashTendered: 10_000_000 });
    await expect(order([{ menuItemId: ctx.fries.id, quantity: 1 }])).rejects.toThrow(/yêu cầu tính tiền/);
    await expect(removeItemByCustomer({ qrToken: ctx.qr, itemId: it1.id })).rejects.toThrow(/chốt tính tiền/);
  });

  it("tiền mặt: phải nhập số tiền ≥ tổng; lưu lại để quán thối tiền", async () => {
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 2 }]); // 50.000đ
    await expect(requestCheckout({ qrToken: ctx.qr, method: "CASH" })).rejects.toThrow(/số tiền/);
    await expect(requestCheckout({ qrToken: ctx.qr, method: "CASH", cashTendered: 40_000 })).rejects.toThrow(/chưa đủ/);
    expect((await db.bill.findUniqueOrThrow({ where: { id: a.billId } })).status).toBe("OPEN");

    await requestCheckout({ qrToken: ctx.qr, method: "CASH", cashTendered: 100_000 });
    const bill = await db.bill.findUniqueOrThrow({ where: { id: a.billId } });
    expect(bill).toMatchObject({ status: "CHECKOUT_REQUESTED", paymentMethod: "CASH", cashTendered: 100_000 });
  });

  it("chuyển khoản: cần quán cài tài khoản; đổi sang chuyển khoản thì xóa số tiền mặt", async () => {
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    await expect(requestCheckout({ qrToken: ctx.qr, method: "VIETQR" })).rejects.toThrow(/chưa cài đặt/);
    await requestCheckout({ qrToken: ctx.qr, method: "CASH", cashTendered: 50_000 });

    await db.restaurant.update({ where: { id: ctx.r.id }, data: { bankBin: "970436", bankAccountNo: "0123456789" } });
    await choosePaymentMethod({ qrToken: ctx.qr, method: "VIETQR" });
    expect(await db.bill.findUniqueOrThrow({ where: { id: a.billId } })).toMatchObject({ paymentMethod: "VIETQR", cashTendered: null });

    await ownerReopenBill({ restaurantId: ctx.r.id, billId: a.billId });
    expect(await db.bill.findUniqueOrThrow({ where: { id: a.billId } })).toMatchObject({ paymentMethod: null, cashTendered: null });
  });

  it("quán xác nhận thu tiền không cần chọn lại: dùng cách trả khách đã chọn", async () => {
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    // Khách chưa chốt → quán phải chọn
    await expect(ownerConfirmPaid({ restaurantId: ctx.r.id, billId: a.billId })).rejects.toThrow(/tiền mặt hay chuyển khoản/);
    await requestCheckout({ qrToken: ctx.qr, method: "CASH", cashTendered: 50_000 });
    await ownerConfirmPaid({ restaurantId: ctx.r.id, billId: a.billId });
    expect(await db.bill.findUniqueOrThrow({ where: { id: a.billId } })).toMatchObject({ status: "PAID", paymentMethod: "CASH", cashTendered: 50_000 });
  });

  it("không Tính tiền được khi bàn chưa có món", async () => {
    await expect(requestCheckout({ qrToken: ctx.qr, method: "CASH", cashTendered: 10_000_000 })).rejects.toThrow(/chưa gọi món/);
  });

  it("quán mở lại hóa đơn → khách gọi thêm được", async () => {
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    await requestCheckout({ qrToken: ctx.qr, method: "CASH", cashTendered: 10_000_000 });
    await ownerReopenBill({ restaurantId: ctx.r.id, billId: a.billId });
    const b = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    expect(b.billId).toBe(a.billId);
    expect(b.seq).toBe(2);
  });

  it("xác nhận đã thu tiền → bàn trống, lần gọi sau mở hóa đơn mới", async () => {
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    await requestCheckout({ qrToken: ctx.qr, method: "CASH", cashTendered: 10_000_000 });
    const paid = await ownerConfirmPaid({ restaurantId: ctx.r.id, billId: a.billId, method: "VIETQR" });
    expect(paid.total).toBe(25000);
    const bill = await db.bill.findUniqueOrThrow({ where: { id: a.billId } });
    expect(bill.status).toBe("PAID");
    expect(bill.paymentMethod).toBe("VIETQR");

    const next = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    expect(next.billId).not.toBe(a.billId);
    expect(next.seq).toBe(1);
  });

  it("trạng thái bàn: Đang trống → Thêm món → Có người → thu tiền → Đang trống", async () => {
    const status = async () => tableStatusOf((await getTablesBoard(ctx.r.id)).find((t) => t.id === ctx.table.id)!.bills);
    expect(await status()).toBe("EMPTY");
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    expect(await status()).toBe("OCCUPIED");
    await requestCheckout({ qrToken: ctx.qr, method: "CASH", cashTendered: 10_000_000 });
    expect(await status()).toBe("OCCUPIED"); // chờ tính tiền vẫn là có người
    await ownerConfirmPaid({ restaurantId: ctx.r.id, billId: a.billId, method: "CASH" });
    expect(await status()).toBe("EMPTY");
  });

  it("bàn đã thanh toán → trống: không ai còn thấy hóa đơn cũ (kể cả người đã gọi món)", async () => {
    const a = await addRound({ qrToken: ctx.qr, lines: [{ menuItemId: ctx.fries.id, quantity: 1, optionIds: [] }], guestToken: "phone-A" });
    // Lúc bàn có người: ai quét QR cũng thấy hóa đơn chung
    expect((await getTableBill(ctx.table.id))?.id).toBe(a.billId);

    await ownerConfirmPaid({ restaurantId: ctx.r.id, billId: a.billId, method: "CASH" });
    expect(await getTableBill(ctx.table.id)).toBeNull();

    // Khách mới gọi món → bàn mở hóa đơn mới
    const b = await addRound({ qrToken: ctx.qr, lines: [{ menuItemId: ctx.fries.id, quantity: 1, optionIds: [] }], guestToken: "phone-NEW" });
    expect((await getTableBill(ctx.table.id))?.id).toBe(b.billId);
  });

  it("đóng bàn mà mọi món đã hủy → hóa đơn CANCELLED (không tính doanh thu)", async () => {
    const a = await order([{ menuItemId: ctx.fries.id, quantity: 1 }]);
    const [it1] = await items(a.billId);
    await removeItemByCustomer({ qrToken: ctx.qr, itemId: it1.id });
    await ownerConfirmPaid({ restaurantId: ctx.r.id, billId: a.billId, method: "CASH" });
    expect((await db.bill.findUniqueOrThrow({ where: { id: a.billId } })).status).toBe("CANCELLED");
  });
});
