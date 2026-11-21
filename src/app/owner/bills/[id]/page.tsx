import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireRolePage, getOwnerRestaurant } from "@/lib/auth";
import { getBillForOwner } from "@/server/bill-service";
import { StatusChip, Pill } from "@/components/ui/status-chip";
import { BillFooterActions, ItemActions } from "@/components/owner/bill-actions";
import { PrintReceiptButton } from "@/components/owner/print-receipt-button";
import { cn, formatVND } from "@/lib/utils";
import type { SelectedOption } from "@/lib/pricing";

export const metadata: Metadata = { title: "Hóa đơn" };

const BILL_STATUS = {
  OPEN: { label: "Đang phục vụ", cls: "bg-sun" },
  CHECKOUT_REQUESTED: { label: "Chờ tính tiền", cls: "bg-tomato text-white" },
  PAID: { label: "Đã thanh toán", cls: "bg-lime" },
  CANCELLED: { label: "Đã đóng", cls: "bg-paper" },
} as const;

export default async function OwnerBillPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRolePage("OWNER");
  const restaurant = (await getOwnerRestaurant(user.id))!;
  const bill = await getBillForOwner(restaurant.id, id);
  if (!bill) notFound();

  const items = bill.rounds.flatMap((r) => r.items);
  const unfinished = items.filter((i) => i.status === "PENDING" || i.status === "PREPARING").length;
  const closable = bill.status === "OPEN" || bill.status === "CHECKOUT_REQUESTED";
  const st = BILL_STATUS[bill.status];

  return (
    <div className="mx-auto max-w-3xl pb-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href="/owner/tables" className="inline-flex items-center gap-1 font-bold text-ink-soft hover:text-ink">
          <ArrowLeft className="size-4" /> Sơ đồ bàn
        </Link>
        <PrintReceiptButton billId={bill.id} />
      </div>

      <div className="pop-lg mb-5 overflow-hidden rounded-[2rem] bg-paper">
        <div className="flex flex-wrap items-center gap-3 bg-forest px-5 py-4 text-white">
          <div className="flex-1">
            <h2 className="text-3xl font-extrabold">{bill.table.name}</h2>
            <p className="text-sm text-cream/70">
              Hóa đơn #{bill.code} · mở lúc {bill.openedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
          <span className={cn("rounded-full border border-cream px-3 py-1 text-sm font-extrabold text-ink", st.cls)}>{st.label}</span>
        </div>
        <div className="flex items-baseline justify-between px-5 py-4">
          <span className="font-bold text-ink-soft">Tổng</span>
          <span className="font-display text-4xl font-extrabold">{formatVND(bill.total)}</span>
        </div>
        {bill.paymentMethod && (
          <p className="border-t border-ink/10 px-5 py-2 text-sm font-bold">
            Khách chọn trả:{" "}
            {bill.paymentMethod === "CASH"
              ? `Tiền mặt${bill.cashTendered != null ? ` — khách đưa ${formatVND(bill.cashTendered)}, thối lại ${formatVND(Math.max(0, bill.cashTendered - bill.total))}` : ""}`
              : `Chuyển khoản (nội dung ${bill.code})`}
          </p>
        )}
      </div>

      <div className="space-y-4">
        {bill.rounds.map((round) => (
          <section key={round.id} className="pop rounded-3xl bg-paper">
            <div className="flex items-center gap-2 border-b border-ink/10 px-4 py-2.5">
              <h3 className="text-lg font-extrabold">Đợt {round.seq}</h3>
              <Pill>{round.createdAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</Pill>
            </div>
            {round.note && <p className="border-b border-dashed border-ink/20 bg-sun/30 px-4 py-2 text-sm font-semibold">“{round.note}”</p>}
            <ul className="divide-y divide-ink/10">
              {round.items.map((i) => {
                const opts = i.selectedOptions as SelectedOption[];
                return (
                  <li key={i.id} className={cn("flex items-start gap-3 px-4 py-3", i.status === "CANCELLED" && "opacity-50")}>
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-ink/10 bg-cream font-extrabold">{i.quantity}</span>
                    <div className="min-w-0 flex-1">
                      <p className={cn("font-bold", i.status === "CANCELLED" && "line-through")}>{i.nameSnapshot}</p>
                      {opts.length > 0 && <p className="text-sm text-ink-soft">{opts.map((o) => o.option).join(" · ")}</p>}
                      {i.note && <p className="text-sm font-semibold text-tomato-dark">“{i.note}”</p>}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <StatusChip status={i.status} />
                        {i.status === "CANCELLED" && i.cancelledBy && (
                          <span className="text-xs font-semibold text-ink-soft">{i.cancelledBy === "CUSTOMER" ? "khách xóa" : "quán hủy"}</span>
                        )}
                        <span className="text-sm font-bold">{formatVND(i.unitPrice * i.quantity)}</span>
                      </div>
                    </div>
                    {closable && <ItemActions itemId={i.id} status={i.status} name={i.nameSnapshot} />}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {closable && (
        <div className="mt-6">
          <BillFooterActions
            billId={bill.id}
            status={bill.status as "OPEN" | "CHECKOUT_REQUESTED"}
            total={bill.total}
            unfinished={unfinished}
            chosen={bill.paymentMethod}
            cashTendered={bill.cashTendered}
          />
        </div>
      )}
    </div>
  );
}
