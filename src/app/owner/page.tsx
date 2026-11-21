import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BellRing, CircleCheckBig, Flame, Receipt, TrendingDown, TrendingUp, UsersRound } from "lucide-react";
import { db } from "@/lib/db";
import { requireRolePage, getOwnerRestaurant } from "@/lib/auth";
import { shiftDay, vnDayKey, vnDayRange } from "@/lib/reconcile";
import { getTablesBoard } from "@/server/bill-service";
import { tableStatusOf } from "@/lib/table-status";
import { MethodChip } from "@/components/owner/method-chip";
import { cn, formatVND, timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Hôm nay" };
export const dynamic = "force-dynamic";

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const vnHour = (d: Date) => new Date(d.getTime() + VN_OFFSET_MS).getUTCHours();

export default async function OwnerToday() {
  const user = await requireRolePage("OWNER");
  const restaurant = (await getOwnerRestaurant(user.id))!;
  const data = await loadToday(restaurant.id);
  return <TodayView {...data} />;
}

async function loadToday(restaurantId: string) {
  const today = vnDayKey();
  const { start, end } = vnDayRange(today);
  const y = vnDayRange(shiftDay(today, -1));

  const [paid, yesterday, tables] = await Promise.all([
    db.bill.findMany({
      where: { restaurantId, status: "PAID", paidAt: { gte: start, lt: end } },
      select: { total: true, paidAt: true, paymentMethod: true },
    }),
    db.bill.aggregate({
      where: { restaurantId, status: "PAID", paidAt: { gte: y.start, lt: y.end } },
      _sum: { total: true },
    }),
    getTablesBoard(restaurantId),
  ]);

  const revenue = paid.reduce((s, b) => s + b.total, 0);
  const cash = paid.filter((b) => b.paymentMethod === "CASH").reduce((s, b) => s + b.total, 0);

  // Doanh thu theo giờ (giờ VN): từ giờ có đơn sớm nhất (hoặc 12 tiếng gần nhất) tới giờ hiện tại.
  const nowHour = vnHour(new Date());
  const firstHour = Math.min(nowHour, Math.max(0, nowHour - 11), ...paid.map((b) => vnHour(b.paidAt!)));
  const hours = Array.from({ length: nowHour - firstHour + 1 }, (_, k) => {
    const h = firstHour + k;
    return { h, total: paid.filter((b) => vnHour(b.paidAt!) === h).reduce((s, b) => s + b.total, 0) };
  });

  const occupied = tables.filter((t) => tableStatusOf(t.bills) === "OCCUPIED").length;
  const openBills = tables.flatMap((t) => t.bills.map((b) => ({ ...b, tableName: t.name })));
  const checkout = openBills
    .filter((b) => b.status === "CHECKOUT_REQUESTED")
    .sort((a, b) => (a.checkoutAt?.getTime() ?? 0) - (b.checkoutAt?.getTime() ?? 0));
  const countItems = (s: string) => openBills.reduce((n, b) => n + b.items.filter((i) => i.status === s).length, 0);

  return {
    today,
    revenue,
    cash,
    transfer: revenue - cash,
    billCount: paid.length,
    yesterday: yesterday._sum.total ?? 0,
    hours,
    tableCount: tables.length,
    occupied,
    checkout: checkout.map((b) => ({ id: b.id, tableName: b.tableName, total: b.total, method: b.paymentMethod, at: b.checkoutAt })),
    pendingItems: countItems("PENDING"),
    pendingTables: openBills.filter((b) => b.items.some((i) => i.status === "PENDING")).map((b) => b.tableName),
    cooking: countItems("PREPARING"),
  };
}

type TodayData = Awaited<ReturnType<typeof loadToday>>;

function greeting() {
  const h = vnHour(new Date());
  if (h < 11) return "Chào buổi sáng";
  if (h < 14) return "Chào buổi trưa";
  if (h < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}

function TodayView(d: TodayData) {
  const now = new Date();
  const dateLabel = new Date(`${d.today}T12:00:00Z`).toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit" });
  const change = d.yesterday > 0 ? Math.round(((d.revenue - d.yesterday) / d.yesterday) * 100) : null;
  const maxHour = Math.max(1, ...d.hours.map((h) => h.total));
  const occPct = d.tableCount ? d.occupied / d.tableCount : 0;
  const actionCount = d.checkout.length + (d.pendingItems > 0 ? 1 : 0);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-2xl font-bold">{greeting()}</h2>
        <span className="text-ink-soft first-letter:uppercase">{dateLabel}</span>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {/* Doanh thu + biểu đồ theo giờ */}
        <section className="rounded-[22px] bg-forest p-5 text-forest-soft md:col-span-2" aria-label="Doanh thu hôm nay">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm text-mint">Doanh thu hôm nay</p>
              <p className="mt-0.5 text-3xl font-bold tracking-tight text-white">{formatVND(d.revenue)}</p>
              {change !== null && (
                <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-forest-3 px-2.5 py-0.5 text-xs font-semibold text-lime">
                  {change >= 0 ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
                  {change >= 0 ? "+" : ""}
                  {change}% so với hôm qua
                </span>
              )}
            </div>
            <span className="text-sm text-mint">{d.billCount} bill</span>
          </div>
          <div className="mt-4 flex h-20 items-end gap-1.5" aria-hidden>
            {d.hours.map((h, i) => (
              <div
                key={h.h}
                title={`${h.h}h: ${formatVND(h.total)}`}
                className={cn("flex-1 rounded-md", i === d.hours.length - 1 ? "bg-coral" : "bg-[#1d9e75]")}
                style={{ height: `${Math.max(5, (h.total / maxHour) * 100)}%` }}
              />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-[#5dcaa5]">
            <span>{d.hours[0]?.h}h</span>
            <span>Bây giờ</span>
          </div>
        </section>

        <div className="grid gap-3">
          <Link href="/owner/tables" className="press rounded-[22px] bg-paper p-5 ring-1 ring-ink/5">
            <p className="text-sm text-ink-soft">Bàn có khách</p>
            <div className="flex items-center gap-3">
              <p className="flex-1 text-3xl font-bold tracking-tight">
                {d.occupied}
                <span className="text-base font-medium text-ink-soft">/{d.tableCount}</span>
              </p>
              <svg width="48" height="48" viewBox="0 0 44 44" aria-hidden>
                <circle cx="22" cy="22" r="17" fill="none" stroke="var(--color-forest-soft)" strokeWidth="6" />
                <circle
                  cx="22"
                  cy="22"
                  r="17"
                  fill="none"
                  stroke="#1d9e75"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${occPct * 106.8} 106.8`}
                  transform="rotate(-90 22 22)"
                />
              </svg>
            </div>
          </Link>
          <Link href="/owner/kitchen" className="press rounded-[22px] bg-paper p-5 ring-1 ring-ink/5">
            <p className="text-sm text-ink-soft">Món đang làm</p>
            <div className="flex items-center">
              <p className="flex-1 text-3xl font-bold tracking-tight">{d.cooking}</p>
              <span className="grid size-11 place-items-center rounded-xl bg-[#eeedfe] text-[#534ab7]">
                <Flame className="size-5" />
              </span>
            </div>
          </Link>
        </div>

        {/* Việc cần làm ngay */}
        <section className="rounded-[22px] bg-paper p-5 ring-1 ring-ink/5 md:col-span-3" aria-label="Việc cần làm ngay">
          <div className="mb-3 flex items-center gap-2">
            <h3 className="flex-1 text-base font-semibold">Việc cần làm ngay</h3>
            {actionCount > 0 && <span className="rounded-full bg-coral-soft px-2.5 py-0.5 text-xs font-semibold text-coral-dark">{actionCount} việc</span>}
          </div>

          {actionCount === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl bg-forest-soft px-4 py-4 text-forest-2">
              <CircleCheckBig className="size-6 shrink-0" />
              <div>
                <p className="font-semibold">Mọi thứ đang ổn</p>
                <p className="text-sm opacity-80">Bàn đòi tính tiền hay món mới sẽ hiện ở đây, kèm chuông báo.</p>
              </div>
            </div>
          ) : (
            <ul className="space-y-2">
              {d.checkout.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas px-3 py-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-coral text-white">
                    <Receipt className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {b.tableName} muốn tính tiền <MethodChip method={b.method} />
                    </p>
                    <p className="text-sm text-ink-soft">
                      {formatVND(b.total)}
                      {b.at && ` · ${timeAgo(b.at, now)}`}
                    </p>
                  </div>
                  <Link
                    href={`/owner/bills/${b.id}`}
                    className="press inline-flex h-10 items-center rounded-xl bg-coral px-4 text-sm font-semibold text-white hover:bg-coral-dark"
                  >
                    Xem và thu tiền
                  </Link>
                </li>
              ))}
              {d.pendingItems > 0 && (
                <li className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas px-3 py-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#ef9f27] text-[#412402]">
                    <BellRing className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{d.pendingItems} món mới chờ nhận</p>
                    <p className="truncate text-sm text-ink-soft">{d.pendingTables.join(", ")}</p>
                  </div>
                  <Link href="/owner/kitchen" className="press inline-flex h-10 items-center gap-1.5 rounded-xl bg-forest px-4 text-sm font-semibold text-white">
                    Mở bếp <ArrowRight className="size-4" />
                  </Link>
                </li>
              )}
            </ul>
          )}
        </section>

        <Link href="/owner/reconcile" className="press flex items-center gap-3 rounded-[22px] bg-[#eaf3de] p-5 text-[#27500a]">
          <div className="flex-1">
            <p className="text-sm text-[#3b6d11]">Tiền mặt hôm nay</p>
            <p className="text-xl font-bold">{formatVND(d.cash)}</p>
          </div>
          <ArrowRight className="size-5 opacity-60" />
        </Link>
        <Link href="/owner/reconcile" className="press flex items-center gap-3 rounded-[22px] bg-[#e6f1fb] p-5 text-[#0c447c]">
          <div className="flex-1">
            <p className="text-sm text-[#185fa5]">Chuyển khoản hôm nay</p>
            <p className="text-xl font-bold">{formatVND(d.transfer)}</p>
          </div>
          <ArrowRight className="size-5 opacity-60" />
        </Link>
        <Link href="/owner/tables" className="press flex items-center gap-3 rounded-[22px] bg-paper p-5 ring-1 ring-ink/5">
          <span className="grid size-10 place-items-center rounded-xl bg-forest-soft text-forest-2">
            <UsersRound className="size-5" />
          </span>
          <div className="flex-1">
            <p className="text-sm text-ink-soft">Bàn trống</p>
            <p className="text-xl font-bold">{d.tableCount - d.occupied}</p>
          </div>
          <ArrowRight className="size-5 text-ink-soft" />
        </Link>
      </div>
    </div>
  );
}
