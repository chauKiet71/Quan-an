import type { Metadata } from "next";
import { QrCode } from "lucide-react";
import { findTableByToken, getTableBill } from "@/server/bill-service";
import { BillClient, type BillView } from "@/components/bill/bill-client";
import { StateScreen } from "@/components/state-screen";
import type { SelectedOption } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Hóa đơn" };

export default async function TableBillPage({ params }: { params: Promise<{ qrToken: string }> }) {
  const { qrToken } = await params;
  const table = await findTableByToken(qrToken);
  if (!table || !table.active || table.restaurant.status !== "ACTIVE") {
    return <StateScreen sticker={<QrCode className="size-14" />} title="QR này không dùng được" tone="bubble" />;
  }

  const bill = await getTableBill(table.id);
  const r = table.restaurant;

  const view: BillView | null = bill && {
    code: bill.code,
    status: bill.status,
    total: bill.total,
    paymentMethod: bill.paymentMethod,
    cashTendered: bill.cashTendered,
    rounds: bill.rounds.map((round) => ({
      seq: round.seq,
      createdAt: round.createdAt.toISOString(),
      note: round.note,
      items: round.items.map((i) => ({
        id: i.id,
        name: i.nameSnapshot,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        note: i.note,
        options: (i.selectedOptions as SelectedOption[]).map((o) => o.option),
        status: i.status,
      })),
    })),
  };

  // Khách chọn chuyển khoản chỉ gửi yêu cầu cho quán; mã VietQR in trên hóa đơn quán mang ra.
  return <BillClient qrToken={qrToken} restaurantName={r.name} tableName={table.name} bill={view} canTransfer={!!(r.bankBin && r.bankAccountNo)} />;
}
