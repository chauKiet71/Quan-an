import "server-only";
import { db } from "@/lib/db";
import { groupReceiptLines } from "@/lib/receipt";
import { bankName, buildVietQrPayload } from "@/lib/vietqr";
import type { SelectedOption } from "@/lib/pricing";
import type { KitchenTicketJob, ReceiptJob } from "@/lib/printer/document";
import type { Restaurant } from "@/generated/prisma/client";
import type { getBillForOwner } from "@/server/bill-service";

type OwnerBill = NonNullable<Awaited<ReturnType<typeof getBillForOwner>>>;

export const fmtTime = (d: Date) =>
  d.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

const fmtClock = (d: Date) => d.toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" });

/** Dữ liệu hóa đơn để in — dùng chung cho trang in qua trình duyệt và in ESC/POS. */
export function buildReceiptJob(restaurant: Restaurant, bill: OwnerBill): ReceiptJob {
  const lines = groupReceiptLines(
    bill.rounds.flatMap((r) =>
      r.items.map((i) => ({
        name: i.nameSnapshot,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        options: (i.selectedOptions as SelectedOption[]).map((o) => o.option),
        note: i.note,
        status: i.status,
      })),
    ),
  );

  let qr: ReceiptJob["qr"] = null;
  // Khách chọn tiền mặt thì không in mã chuyển khoản.
  if (bill.status !== "PAID" && bill.paymentMethod !== "CASH" && bill.total > 0 && restaurant.bankBin && restaurant.bankAccountNo) {
    qr = {
      payload: buildVietQrPayload({
        bankBin: restaurant.bankBin,
        accountNo: restaurant.bankAccountNo,
        amount: bill.total,
        addInfo: bill.code,
      }),
      bankName: bankName(restaurant.bankBin),
      accountNo: restaurant.bankAccountNo,
      accountName: restaurant.bankAccountName,
    };
  }

  return {
    restaurant: { name: restaurant.name, address: restaurant.address, phone: restaurant.phone },
    tableName: bill.table.name,
    billCode: bill.code,
    status: bill.status,
    paymentMethod: bill.paymentMethod,
    cashTendered: bill.cashTendered,
    openedAt: fmtTime(bill.openedAt),
    printedAt: fmtTime(new Date()),
    lines,
    total: bill.total,
    qr,
  };
}

/** Phiếu bếp của 1 đợt gọi món (bỏ món đã hủy). Chỉ tìm trong quán của chủ quán. */
export async function getKitchenTicket(restaurantId: string, roundId: string): Promise<KitchenTicketJob | null> {
  const round = await db.orderRound.findFirst({
    where: { id: roundId, bill: { restaurantId } },
    include: {
      items: { where: { status: { not: "CANCELLED" } }, orderBy: { createdAt: "asc" } },
      bill: { select: { code: true, table: { select: { name: true } } } },
    },
  });
  if (!round) return null;
  return {
    tableName: round.bill.table.name,
    billCode: round.bill.code,
    seq: round.seq,
    createdAt: fmtClock(round.createdAt),
    note: round.note,
    items: round.items.map((i) => ({
      name: i.nameSnapshot,
      quantity: i.quantity,
      options: (i.selectedOptions as SelectedOption[]).map((o) => o.option),
      note: i.note,
    })),
  };
}
