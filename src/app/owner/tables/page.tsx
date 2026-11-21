import type { Metadata } from "next";
import Link from "next/link";
import { Plus, UsersRound } from "lucide-react";
import { tableStatusOf } from "@/lib/table-status";
import { requireRolePage, getOwnerRestaurant } from "@/lib/auth";
import { getTablesBoard } from "@/server/bill-service";
import { cn, formatVND } from "@/lib/utils";
import { OwnerSubTabs, TABLE_TABS } from "@/components/owner/owner-nav";

export const metadata: Metadata = { title: "Bàn" };

export default async function TablesPage() {
  const user = await requireRolePage("OWNER");
  const restaurant = (await getOwnerRestaurant(user.id))!;
  const tables = await getTablesBoard(restaurant.id);

  const occupied = tables.filter((t) => tableStatusOf(t.bills) === "OCCUPIED").length;
  const waiting = tables.filter((t) => t.bills[0]?.status === "CHECKOUT_REQUESTED").length;

  return (
    <>
      <OwnerSubTabs tabs={TABLE_TABS} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-2xl font-bold">Sơ đồ bàn</h2>
        <Chip cls="bg-paper text-ink-soft ring-1 ring-ink/5">Trống {tables.length - occupied}</Chip>
        <Chip cls="bg-forest-soft text-forest-2">Có khách {occupied - waiting}</Chip>
        <Chip cls="bg-coral text-white">Chờ tính tiền {waiting}</Chip>
        <Link
          href="/owner/qr"
          className="press inline-flex h-9 items-center gap-1.5 rounded-xl bg-paper px-3 text-sm font-semibold ring-1 ring-ink/5 hover:bg-canvas"
        >
          <Plus className="size-4" /> Thêm bàn
        </Link>
      </div>

      {tables.length === 0 ? (
        <p className="rounded-[22px] bg-paper px-4 py-10 text-center font-medium text-ink-soft ring-1 ring-ink/5">
          Chưa có bàn nào. Vào tab “Mã QR bàn” ở trên để tạo bàn và in mã QR.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {tables.map((t) => {
            const bill = t.bills[0];
            const waitingPay = bill?.status === "CHECKOUT_REQUESTED";
            const pendingCount = bill?.items.filter((i) => i.status === "PENDING").length ?? 0;
            const cookingCount = bill?.items.filter((i) => i.status === "PREPARING").length ?? 0;
            const sub = !bill
              ? "Trống"
              : waitingPay
                ? bill.paymentMethod === "CASH"
                  ? "Tiền mặt · chờ thu"
                  : bill.paymentMethod === "VIETQR"
                    ? "Chuyển khoản · chờ thu"
                    : "Chờ tính tiền"
                : pendingCount > 0
                  ? `${pendingCount} món chờ nhận`
                  : cookingCount > 0
                    ? `${cookingCount} món đang làm`
                    : "Đang ăn";
            const body = (
              <div
                className={cn(
                  "flex min-h-32 flex-col rounded-[22px] p-4 transition-colors",
                  bill && "press",
                  !bill && "bg-paper ring-1 ring-ink/5",
                  bill && !waitingPay && "bg-forest text-forest-soft hover:bg-forest-2",
                  waitingPay && "bg-coral text-white hover:bg-coral-dark",
                )}
              >
                <div className="flex items-center gap-2">
                  <span className={cn("min-w-0 flex-1 truncate text-lg font-bold", bill ? "text-white" : "text-ink-soft")}>{t.name}</span>
                  {waitingPay ? (
                    <span className="ping-dot size-2.5 shrink-0 rounded-full bg-white text-white" aria-label="Chờ tính tiền" />
                  ) : bill ? (
                    <UsersRound className="size-4 shrink-0 text-[#5dcaa5]" aria-hidden />
                  ) : null}
                </div>
                <div className="mt-auto pt-3">
                  {bill && <p className="text-xl font-bold tracking-tight text-white">{formatVND(bill.total)}</p>}
                  <p className={cn("text-sm", !bill && "text-ink-soft", bill && !waitingPay && "text-mint", waitingPay && "text-coral-soft")}>{sub}</p>
                </div>
              </div>
            );
            return <li key={t.id}>{bill ? <Link href={`/owner/bills/${bill.id}`}>{body}</Link> : body}</li>;
          })}
        </ul>
      )}
    </>
  );
}

function Chip({ cls, children }: { cls: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex h-7 items-center rounded-full px-3 text-xs font-semibold", cls)}>{children}</span>;
}
