import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { getOwnerRestaurant, requireRolePage } from "@/lib/auth";
import { getBillForOwner } from "@/server/bill-service";
import { buildReceiptJob } from "@/server/print-jobs";
import { Receipt } from "@/components/print/receipt";
import { parseReceiptWidth } from "@/lib/receipt";

export const metadata: Metadata = { title: "In hóa đơn" };
export const dynamic = "force-dynamic";

/** Trang chỉ chứa hóa đơn để in (nút "In hóa đơn" nạp trang này vào iframe ẩn rồi gọi print()). */
export default async function PrintBillPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ w?: string }>;
}) {
  const [{ id }, { w }] = await Promise.all([params, searchParams]);
  const user = await requireRolePage("OWNER");
  const restaurant = await getOwnerRestaurant(user.id);
  if (!restaurant) notFound();
  const bill = await getBillForOwner(restaurant.id, id);
  if (!bill) notFound();

  const { qr, ...job } = buildReceiptJob(restaurant, bill);
  return (
    <Receipt
      width={parseReceiptWidth(w)}
      data={{
        ...job,
        qr: qr && {
          // Mã QR đen trắng thuần, độ phân giải cao để máy in nhiệt in rõ.
          dataUrl: await QRCode.toDataURL(qr.payload, { margin: 1, width: 360, errorCorrectionLevel: "M" }),
          bankName: qr.bankName,
          accountNo: qr.accountNo,
          accountName: qr.accountName,
        },
      }}
    />
  );
}
