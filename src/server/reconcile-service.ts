import "server-only";
import { db } from "@/lib/db";
import { reconcile, vnDayRange } from "@/lib/reconcile";

/** Số liệu hệ thống của một ngày (giờ VN) — phần "dự kiến" để đối chiếu với tiền thật. */
export async function getDaySales(restaurantId: string, day: string) {
  const { start, end } = vnDayRange(day);
  const paidAt = { gte: start, lt: end };

  const [byMethod, transfers, cancelledItems, closedEmpty] = await Promise.all([
    db.bill.groupBy({
      by: ["paymentMethod"],
      where: { restaurantId, status: "PAID", paidAt },
      _sum: { total: true },
      _count: true,
    }),
    db.bill.findMany({
      where: { restaurantId, status: "PAID", paymentMethod: "VIETQR", paidAt },
      select: { id: true, code: true, total: true, paidAt: true, table: { select: { name: true } } },
      orderBy: { paidAt: "asc" },
    }),
    // Món quán tự hủy trong ngày — chỗ dễ "xóa món sau khi đã thu tiền" nhất, cần xem lại.
    db.orderItem.findMany({
      where: { cancelledBy: "OWNER", status: "CANCELLED", statusChangedAt: paidAt, bill: { restaurantId } },
      select: { quantity: true, unitPrice: true },
    }),
    // Bàn đóng mà hóa đơn 0đ (mọi món đều bị hủy).
    db.bill.count({ where: { restaurantId, status: "CANCELLED", paidAt } }),
  ]);

  const sum = (m: "CASH" | "VIETQR") => byMethod.find((r) => r.paymentMethod === m)?._sum.total ?? 0;
  const count = (m: "CASH" | "VIETQR") => byMethod.find((r) => r.paymentMethod === m)?._count ?? 0;
  return {
    cashSales: sum("CASH"),
    cashBills: count("CASH"),
    transferSales: sum("VIETQR"),
    transferBills: count("VIETQR"),
    billCount: byMethod.reduce((s, r) => s + r._count, 0),
    transfers: transfers.map((b) => ({ id: b.id, code: b.code, total: b.total, paidAt: b.paidAt!, table: b.table.name })),
    ownerCancelled: {
      count: cancelledItems.reduce((s, i) => s + i.quantity, 0),
      value: cancelledItems.reduce((s, i) => s + i.quantity * i.unitPrice, 0),
    },
    closedEmpty,
  };
}

export type DaySales = Awaited<ReturnType<typeof getDaySales>>;

/** Bàn đang có hóa đơn chưa thanh toán — chưa vào doanh thu, chốt ngày lúc này sẽ thiếu. */
export async function getUnclosedBills(restaurantId: string) {
  const r = await db.bill.aggregate({
    where: { restaurantId, status: { in: ["OPEN", "CHECKOUT_REQUESTED"] } },
    _sum: { total: true },
    _count: true,
  });
  return { count: r._count, total: r._sum.total ?? 0 };
}

export async function getClosing(restaurantId: string, day: string) {
  return db.cashClosing.findUnique({ where: { restaurantId_day: { restaurantId, day } } });
}

/** Tiền thối gợi ý cho đầu ngày = tiền để lại trong két ở lần chốt gần nhất trước đó. */
export async function suggestOpeningFloat(restaurantId: string, day: string) {
  const prev = await db.cashClosing.findFirst({
    where: { restaurantId, day: { lt: day } },
    orderBy: { day: "desc" },
    select: { nextFloat: true },
  });
  return prev?.nextFloat ?? null;
}

export async function listClosings(restaurantId: string, take = 14) {
  const rows = await db.cashClosing.findMany({ where: { restaurantId }, orderBy: { day: "desc" }, take });
  return rows.map((c) => ({ ...c, result: reconcile(c) }));
}

/**
 * Chốt (hoặc chốt lại) một ngày. Số dự kiến luôn tính lại ở server từ hóa đơn —
 * không tin số từ trình duyệt gửi lên.
 */
export async function saveClosing(input: {
  restaurantId: string;
  day: string;
  openingFloat: number;
  cashExpenses: number;
  countedCash: number;
  bankReceived: number;
  nextFloat: number;
  note: string | null;
}) {
  const sales = await getDaySales(input.restaurantId, input.day);
  const data = {
    openingFloat: input.openingFloat,
    cashExpenses: input.cashExpenses,
    countedCash: input.countedCash,
    bankReceived: input.bankReceived,
    nextFloat: input.nextFloat,
    note: input.note,
    cashSales: sales.cashSales,
    transferSales: sales.transferSales,
    billCount: sales.billCount,
  };
  const saved = await db.cashClosing.upsert({
    where: { restaurantId_day: { restaurantId: input.restaurantId, day: input.day } },
    create: { restaurantId: input.restaurantId, day: input.day, ...data },
    update: data,
  });
  return { closing: saved, result: reconcile(saved) };
}
