import type { Metadata } from "next";
import Link from "next/link";
import { LogOut, Receipt, Store, TrendingUp, Users } from "lucide-react";
import { db } from "@/lib/db";
import { requireRolePage } from "@/lib/auth";
import { logout } from "@/server/actions/auth";
import { Logo } from "@/components/logo";
import { RestaurantStatusButtons, UserLockButton } from "@/components/admin/admin-actions";
import { cn, formatVND } from "@/lib/utils";

export const metadata: Metadata = { title: "Quản trị" };
export const dynamic = "force-dynamic";

const R_STATUS = {
  PENDING: { label: "Chờ duyệt", cls: "bg-sun" },
  ACTIVE: { label: "Hoạt động", cls: "bg-lime" },
  SUSPENDED: { label: "Đã khóa", cls: "bg-bubble" },
} as const;
const ROLE = { ADMIN: "Quản trị", OWNER: "Chủ quán", CUSTOMER: "Khách" } as const;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const me = await requireRolePage("ADMIN");
  const { tab = "restaurants" } = await searchParams;
  const todayVN = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
  const startOfDay = new Date(`${todayVN}T00:00:00+07:00`);

  const [restaurants, users, pendingCount, userCount, today] = await Promise.all([
    db.restaurant.findMany({
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      include: { owner: { select: { name: true, email: true } }, _count: { select: { tables: true, menuItems: true } } },
    }),
    tab === "users" ? db.user.findMany({ orderBy: { createdAt: "desc" }, take: 200 }) : Promise.resolve([]),
    db.restaurant.count({ where: { status: "PENDING" } }),
    db.user.count(),
    db.bill.aggregate({ where: { status: "PAID", paidAt: { gte: startOfDay } }, _sum: { total: true }, _count: true }),
  ]);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-cream/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Logo href="/admin" />
          <span className="rounded-full bg-forest-soft px-2.5 py-0.5 text-xs font-bold text-forest-3">ADMIN</span>
          <form action={logout} className="ml-auto">
            <button className="press flex h-10 items-center gap-1.5 rounded-full border border-line bg-paper px-4 text-sm font-semibold hover:bg-canvas">
              <LogOut className="size-4" /> Đăng xuất
            </button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <h1 className="text-3xl font-extrabold">Tổng quan hệ thống</h1>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat cls="bg-sun" icon={<Store className="size-5" />} label="Quán" value={String(restaurants.length)} sub={`${pendingCount} chờ duyệt`} />
          <Stat cls="bg-paper" icon={<Users className="size-5" />} label="Tài khoản" value={String(userCount)} />
          <Stat cls="bg-lime" icon={<TrendingUp className="size-5" />} label="Doanh thu hôm nay" value={formatVND(today._sum.total ?? 0)} />
          <Stat cls="bg-grape" icon={<Receipt className="size-5" />} label="Hóa đơn hôm nay" value={String(today._count)} />
        </div>

        <nav className="flex gap-2" aria-label="Chọn bảng">
          {[
            { key: "restaurants", label: `Quán${pendingCount ? ` (${pendingCount} chờ duyệt)` : ""}` },
            { key: "users", label: "Tài khoản" },
          ].map((t) => (
            <Link
              key={t.key}
              href={`/admin?tab=${t.key}`}
              aria-current={tab === t.key ? "page" : undefined}
              className={cn(
                "press flex h-11 items-center rounded-2xl border border-ink/10 px-4 font-bold",
                tab === t.key ? "border-forest bg-forest text-white" : "bg-paper",
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        {tab === "users" ? (
          <div className="pop overflow-x-auto rounded-3xl bg-paper">
            <table className="w-full min-w-[640px] text-left">
              <thead className="border-b border-ink/10 text-sm">
                <tr>
                  <th className="px-4 py-3">Tên</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Vai trò</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3">
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-bold">{u.name}</td>
                    <td className="px-4 py-3">{u.email}</td>
                    <td className="px-4 py-3">{ROLE[u.role]}</td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-bold", u.status === "ACTIVE" ? "bg-lime" : "bg-bubble")}>
                        {u.status === "ACTIVE" ? "Hoạt động" : "Đã khóa"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <UserLockButton id={u.id} locked={u.status === "LOCKED"} self={u.id === me.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {restaurants.map((r) => (
              <li key={r.id} className="pop flex flex-col gap-3 rounded-3xl bg-paper p-4">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-xl font-extrabold">{r.name}</p>
                    <p className="text-sm text-ink-soft">{r.address ?? "Chưa có địa chỉ"}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold", R_STATUS[r.status].cls)}>
                    {R_STATUS[r.status].label}
                  </span>
                </div>
                <p className="text-sm">
                  Chủ quán: <b>{r.owner.name}</b> · {r.owner.email}
                </p>
                <div className="flex items-center gap-3">
                  <p className="flex-1 text-sm text-ink-soft">
                    {r._count.menuItems} món · {r._count.tables} bàn · tạo {r.createdAt.toLocaleDateString("vi-VN")}
                  </p>
                  <RestaurantStatusButtons id={r.id} status={r.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

function Stat({ cls, icon, label, value, sub }: { cls: string; icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className={cn("pop rounded-3xl p-4", cls)}>
      <p className="flex items-center gap-1.5 text-sm font-bold">
        {icon}
        {label}
      </p>
      <p className="mt-1 font-display text-2xl font-extrabold">{value}</p>
      {sub && <p className="text-sm font-semibold opacity-75">{sub}</p>}
    </div>
  );
}
