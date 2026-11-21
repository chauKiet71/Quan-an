import type { Metadata } from "next";
import Link from "next/link";
import { requireRolePage, getOwnerRestaurant } from "@/lib/auth";
import { isDayKey, vnDayKey } from "@/lib/reconcile";
import { cn, formatVND } from "@/lib/utils";
import { DiffPill, ReconcileForm } from "@/components/owner/reconcile-form";
import { BOOKS_TABS, OwnerSubTabs } from "@/components/owner/owner-nav";
import { DateRangeFilter } from "@/components/owner/date-range-filter";
import {
  getClosing,
  getDaySales,
  getUnclosedBills,
  listClosings,
  suggestOpeningFloat,
} from "@/server/reconcile-service";

export const metadata: Metadata = { title: "Đối soát" };
export const dynamic = "force-dynamic";

export default async function ReconcilePage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  const user = await requireRolePage("OWNER");
  const restaurant = (await getOwnerRestaurant(user.id))!;
  const today = vnDayKey();
  const raw = (await searchParams).day;
  const day = raw && isDayKey(raw) && raw <= today ? raw : today;
  const isToday = day === today;

  const [sales, closing, suggestedFloat, unclosed, closings] =
    await Promise.all([
      getDaySales(restaurant.id, day),
      getClosing(restaurant.id, day),
      suggestOpeningFloat(restaurant.id, day),
      isToday ? getUnclosedBills(restaurant.id) : Promise.resolve(null),
      listClosings(restaurant.id, 120),
    ]);

  const label = new Date(`${day}T12:00:00Z`).toLocaleDateString("vi-VN", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  const history = closings.slice(0, 14);

  return (
    <div className="space-y-3">
      {/* Cùng bố cục với trang Doanh thu: tiêu đề, bên dưới là tab con */}
      <div>
        <h2 className="mb-3 text-2xl font-bold">Sổ sách</h2>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 [&>nav]:mb-0">
          <OwnerSubTabs tabs={BOOKS_TABS} />
          {/* Đối soát làm theo từng ngày nên bộ lọc chọn một ngày */}
          <DateRangeFilter value={{ from: day, to: day }} today={today} mode="single" />
        </div>
      </div>

      {/*
        Màn lớn chia 2 cột — trái là phần đối soát, phải là các ngày đã chốt.
        Màn nhỏ xếp 1 cột: đối soát → lịch sử. Chọn ngày bằng bộ lọc thời gian ở trên.
      */}
      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_23rem] 2xl:grid-cols-[minmax(0,1fr)_27rem]">
        <div className="min-w-0">
          <ReconcileForm
            key={`${day}-${closing?.updatedAt.toISOString() ?? "new"}`}
            day={day}
            dayLabel={`${label}${isToday ? " · hôm nay" : ""}`}
            sales={{
              ...sales,
              transfers: sales.transfers.map((t) => ({
                ...t,
                paidAt: t.paidAt.toISOString(),
              })),
            }}
            unclosed={unclosed}
            suggestedFloat={suggestedFloat}
            closing={
              closing && {
                openingFloat: closing.openingFloat,
                cashExpenses: closing.cashExpenses,
                countedCash: closing.countedCash,
                bankReceived: closing.bankReceived,
                nextFloat: closing.nextFloat,
                note: closing.note,
                cashSales: closing.cashSales,
                transferSales: closing.transferSales,
                updatedAt: closing.updatedAt.toISOString(),
              }
            }
          />
        </div>

        <section
          className="@container rounded-[22px] bg-paper p-5 ring-1 ring-ink/5"
          aria-labelledby="history-title"
        >
          <div className="mb-1 flex items-center gap-2">
            <h3 id="history-title" className="flex-1 text-base font-semibold">
              Các ngày đã chốt
            </h3>
            <span className="hidden text-xs text-ink-soft @lg:inline">
              Doanh thu · Tiền mặt · Chuyển khoản · Mang về
            </span>
          </div>
          {history.length === 0 ? (
            <p className="py-4 text-sm text-ink-soft">
              Chưa chốt ngày nào. Cuối ngày đếm tiền mặt ở quầy rồi bấm “Chốt ngày” ở trên
              nhé.
            </p>
          ) : (
            <ul>
              {history.map((h) => (
                <li key={h.id}>
                  <Link
                    href={`?day=${h.day}`}
                    className={cn(
                      "-mx-2 grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-3 gap-y-1 rounded-xl border-t border-ink/5 px-2 py-2.5 text-sm hover:bg-canvas @lg:grid-cols-[3.5rem_1fr_auto_auto_7rem]",
                      h.day === day && "bg-forest-soft hover:bg-forest-soft",
                    )}
                  >
                    <span className="font-semibold">
                      {h.day.slice(8)}/{h.day.slice(5, 7)}
                    </span>
                    <span>{formatVND(h.result.totalSales)}</span>
                    <span className="flex flex-wrap justify-end gap-1 @lg:contents">
                      <DiffPill diff={h.result.cashDiff} prefix="TM" />
                      <DiffPill diff={h.result.transferDiff} prefix="CK" />
                    </span>
                    <span className="hidden text-right text-ink-soft @lg:block">
                      {formatVND(h.result.handover)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
