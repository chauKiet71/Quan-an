import type { Metadata } from "next";
import { Banknote, Landmark, Receipt, TrendingUp } from "lucide-react";
import { db } from "@/lib/db";
import { requireRolePage, getOwnerRestaurant } from "@/lib/auth";
import { cn, formatVND } from "@/lib/utils";
import { BOOKS_TABS, OwnerSubTabs } from "@/components/owner/owner-nav";
import { DateRangeFilter } from "@/components/owner/date-range-filter";
import {
  COMPARE_OPTIONS,
  compareRange,
  eachDay,
  formatRange,
  parseCompare,
  parseRange,
  type CompareKind,
  type DayRange,
} from "@/lib/date-range";
import { vnDayKey, vnDayRange } from "@/lib/reconcile";

export const metadata: Metadata = { title: "Doanh thu" };

const TZ = "Asia/Ho_Chi_Minh";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; cmp?: string }> }) {
  const user = await requireRolePage("OWNER");
  const restaurant = (await getOwnerRestaurant(user.id))!;
  const todayKey = vnDayKey();
  const { from, to, cmp } = await searchParams;
  // Mặc định 14 ngày gần nhất (như trước khi có bộ lọc).
  const range = parseRange(from, to, todayKey, "last14");
  const compare = parseCompare(cmp);
  const [{ days, top, cash, transfer }, prev] = await Promise.all([
    loadReport(restaurant.id, range),
    compare ? loadTotals(restaurant.id, compareRange(range, compare)) : Promise.resolve(null),
  ]);

  const total = days.reduce((s, d) => s + d.revenue, 0);
  const billCount = days.reduce((s, d) => s + d.bills, 0);
  const max = Math.max(1, ...days.map((d) => d.revenue));
  const topMax = Math.max(1, ...top.map((t) => Number(t.qty)));

  return (
    <ReportView
      range={range}
      todayKey={todayKey}
      compare={compare}
      prev={prev}
      days={days}
      top={top}
      cash={cash}
      transfer={transfer}
      total={total}
      billCount={billCount}
      max={max}
      topMax={topMax}
    />
  );
}

type Totals = { total: number; bills: number; cash: number; transfer: number };

/** Tổng doanh thu / số hóa đơn / theo cách trả của một khoảng ngày (dùng cho kỳ so sánh). */
async function loadTotals(restaurantId: string, range: DayRange): Promise<Totals> {
  const rows = await db.bill.groupBy({
    by: ["paymentMethod"],
    where: { restaurantId, status: "PAID", paidAt: { gte: vnDayRange(range.from).start, lt: vnDayRange(range.to).end } },
    _sum: { total: true },
    _count: { _all: true },
  });
  const sum = (m?: string) => rows.filter((r) => !m || r.paymentMethod === m).reduce((s, r) => s + Number(r._sum.total ?? 0), 0);
  return {
    total: sum(),
    bills: rows.reduce((s, r) => s + r._count._all, 0),
    cash: sum("CASH"),
    transfer: sum("VIETQR"),
  };
}

/** Tải số liệu trong khoảng ngày (ngoài component để giữ render thuần). */
async function loadReport(restaurantId: string, range: DayRange) {
  const since = vnDayRange(range.from).start;
  const until = vnDayRange(range.to).end;
  const restaurant = { id: restaurantId };

  const [daily, top, methods] = await Promise.all([
    db.$queryRaw<{ day: string; revenue: bigint; bills: bigint }[]>`
      -- paidAt là timestamp (không múi giờ) lưu theo UTC → đổi sang giờ Việt Nam trước khi nhóm theo ngày
      SELECT to_char(date_trunc('day', ("paidAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ}), 'YYYY-MM-DD') AS day,
             SUM(total)::bigint AS revenue, COUNT(*)::bigint AS bills
      FROM "Bill"
      WHERE "restaurantId" = ${restaurant.id} AND status = 'PAID' AND "paidAt" >= ${since} AND "paidAt" < ${until}
      GROUP BY 1 ORDER BY 1`,
    db.$queryRaw<{ name: string; qty: bigint; revenue: bigint }[]>`
      SELECT i."nameSnapshot" AS name, SUM(i.quantity)::bigint AS qty, SUM(i.quantity * i."unitPrice")::bigint AS revenue
      FROM "OrderItem" i JOIN "Bill" b ON b.id = i."billId"
      WHERE b."restaurantId" = ${restaurant.id} AND b.status = 'PAID' AND b."paidAt" >= ${since} AND b."paidAt" < ${until} AND i.status <> 'CANCELLED'
      GROUP BY 1 ORDER BY 2 DESC LIMIT 8`,
    db.bill.groupBy({
      by: ["paymentMethod"],
      where: { restaurantId: restaurant.id, status: "PAID", paidAt: { gte: since, lt: until } },
      _sum: { total: true },
    }),
  ]);

  // Đủ mọi ngày trong khoảng, kể cả ngày không có đơn.
  const byDay = new Map(daily.map((d) => [d.day, d]));
  const days = eachDay(range).map((key) => {
    const row = byDay.get(key);
    return {
      key,
      label: `${key.slice(8)}/${key.slice(5, 7)}`,
      revenue: Number(row?.revenue ?? 0),
      bills: Number(row?.bills ?? 0),
    };
  });
  const cash = Number(methods.find((m) => m.paymentMethod === "CASH")?._sum.total ?? 0);
  const transfer = Number(methods.find((m) => m.paymentMethod === "VIETQR")?._sum.total ?? 0);
  return { days, top, cash, transfer };
}

type Day = { key: string; label: string; revenue: number; bills: number };

function ReportView({
  range,
  todayKey,
  compare,
  prev,
  days,
  top,
  cash,
  transfer,
  total,
  billCount,
  max,
  topMax,
}: {
  range: DayRange;
  todayKey: string;
  compare: CompareKind | null;
  prev: Totals | null;
  days: Day[];
  top: { name: string; qty: bigint; revenue: bigint }[];
  cash: number;
  transfer: number;
  total: number;
  billCount: number;
  max: number;
  topMax: number;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="mb-3 text-2xl font-bold">Sổ sách</h2>
        <div className="flex flex-wrap items-center justify-between gap-3 [&>nav]:mb-0">
          <OwnerSubTabs tabs={BOOKS_TABS} />
          <DateRangeFilter value={range} today={todayKey} compare={compare} />
        </div>
      </div>

      {compare && prev && (
        <p className="-mb-3 text-sm text-ink-soft">
          So sánh với {COMPARE_OPTIONS.find((o) => o.key === compare)!.label.toLowerCase()}: {formatRange(compareRange(range, compare))}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          cls="bg-lime"
          icon={<TrendingUp className="size-5" />}
          label="Doanh thu"
          value={formatVND(total)}
          sub={`${billCount} hóa đơn`}
          delta={prev && pctChange(total, prev.total)}
        />
        <Stat
          cls="bg-sun"
          icon={<Receipt className="size-5" />}
          label="Trung bình mỗi ngày"
          value={formatVND(Math.round(total / days.length))}
          sub={`${days.length} ngày`}
          delta={prev && pctChange(total, prev.total)}
        />
        <Stat cls="bg-paper" icon={<Banknote className="size-5" />} label="Tiền mặt" value={formatVND(cash)} delta={prev && pctChange(cash, prev.cash)} />
        <Stat
          cls="bg-grape"
          icon={<Landmark className="size-5" />}
          label="Chuyển khoản"
          value={formatVND(transfer)}
          delta={prev && pctChange(transfer, prev.transfer)}
        />
      </div>

      <section className="pop rounded-3xl bg-paper p-5">
        <h3 className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 text-xl font-extrabold">
          Doanh thu theo ngày
          <span className="text-sm font-medium text-ink-soft">{formatRange(range)}</span>
        </h3>
        <div
          className={cn("flex h-56 items-end", days.length > 31 ? "gap-px" : days.length > 14 ? "gap-1" : "gap-1.5 sm:gap-2.5")}
          role="img"
          aria-label={`Biểu đồ doanh thu ${formatRange(range)}`}
        >
          {days.map((d, i) => (
            <div key={d.key} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
              <span className="hidden text-[10px] font-bold opacity-0 transition-opacity group-hover:opacity-100 sm:block">
                {d.revenue ? `${Math.round(d.revenue / 1000)}k` : ""}
              </span>
              <div
                className={cn("w-full rounded-t-md", d.key === todayKey ? "bg-tomato" : "bg-forest-3/70")}
                style={{ height: `${Math.max(2, (d.revenue / max) * 100)}%` }}
                title={`${d.label}: ${formatVND(d.revenue)} · ${d.bills} hóa đơn`}
              />
              {/* Nhiều ngày thì chỉ ghi nhãn cách quãng cho khỏi chồng chữ */}
              <span className="h-3 text-[10px] font-semibold text-ink-soft">
                {i % Math.ceil(days.length / 16) === 0 ? (days.length > 31 ? d.label : d.label.slice(0, 2)) : ""}
              </span>
            </div>
          ))}
        </div>
        <table className="sr-only">
          <caption>Doanh thu theo ngày</caption>
          <tbody>
            {days.map((d) => (
              <tr key={d.key}>
                <td>{d.label}</td>
                <td>{formatVND(d.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="pop rounded-3xl bg-paper p-5">
        <h3 className="mb-4 text-xl font-extrabold">Món bán chạy</h3>
        {top.length === 0 ? (
          <p className="text-ink-soft">Chưa có dữ liệu — thanh toán vài hóa đơn là có liền.</p>
        ) : (
          <ol className="space-y-3">
            {top.map((t, i) => (
              <li key={t.name} className="flex items-center gap-3">
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg border border-ink/10 font-extrabold", i === 0 ? "bg-sun" : "bg-cream")}>
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2 text-sm font-bold">
                    <span className="truncate">{t.name}</span>
                    <span className="shrink-0">
                      {Number(t.qty)} phần · {formatVND(Number(t.revenue))}
                    </span>
                  </div>
                  <div className="mt-1 h-3 rounded-full border border-ink/10 bg-cream">
                    <div className="h-full rounded-full bg-lime" style={{ width: `${(Number(t.qty) / topMax) * 100}%` }} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

/** % thay đổi so với kỳ so sánh; kỳ trước bằng 0 thì không tính được (null). */
function pctChange(cur: number, prev: number): number | null {
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / prev) * 100);
}

function Stat({
  cls,
  icon,
  label,
  value,
  sub,
  delta,
}: {
  cls: string;
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  /** undefined: không so sánh; null: kỳ trước không có doanh thu */
  delta?: number | null;
}) {
  return (
    <div className={cn("pop rounded-3xl p-4", cls)}>
      <p className="flex items-center gap-1.5 text-sm font-bold">
        {icon}
        {label}
      </p>
      <p className="mt-1 font-display text-2xl font-extrabold">{value}</p>
      {sub && <p className="text-sm font-semibold opacity-75">{sub}</p>}
      {delta !== undefined && (
        <p
          className={cn(
            "mt-2 inline-flex items-center gap-1 rounded-full bg-paper/70 px-2 py-0.5 text-xs font-bold",
            delta === null ? "text-ink-soft" : delta > 0 ? "text-forest-3" : delta < 0 ? "text-[#c2410c]" : "text-ink-soft",
          )}
        >
          {delta === null ? "Kỳ trước chưa có" : `${delta > 0 ? "▲" : delta < 0 ? "▼" : "•"} ${Math.abs(delta)}%`}
        </p>
      )}
    </div>
  );
}
