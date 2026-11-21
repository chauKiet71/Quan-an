import type { Metadata } from "next";
import Link from "next/link";
import { Clock4, LogOut, Store, UtensilsCrossed } from "lucide-react";
import { PushAutoSync } from "@/components/owner/push-settings";
import { getOwnerRestaurant, requireRolePage } from "@/lib/auth";
import { logout } from "@/server/actions/auth";
import { countCheckoutRequests, countPendingItems } from "@/server/bill-service";
import { OwnerBottomNav, OwnerSideNav } from "@/components/owner/owner-nav";
import { OwnerLive } from "@/components/owner/owner-live";
import { OpenToggle } from "@/components/owner/open-toggle";
import { StateScreen } from "@/components/state-screen";

export const dynamic = "force-dynamic";

// iPhone: biểu tượng + chế độ app khi "Thêm vào MH chính" (bắt buộc để có Web Push trên iOS).
export const metadata: Metadata = {
  icons: { apple: "/pwa-icon/180" },
  appleWebApp: { capable: true, title: "Quán của tôi", statusBarStyle: "default" },
};

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRolePage("OWNER");
  const restaurant = await getOwnerRestaurant(user.id);
  if (!restaurant) {
    return <StateScreen sticker={<Store className="size-14" />} title="Bạn chưa có quán" description="Liên hệ quản trị viên để được hỗ trợ." />;
  }
  const active = restaurant.status === "ACTIVE";
  // Số món "Chờ xác nhận" (chấm số trên mục Bếp) và số bàn "Chờ tính tiền" (mục Bàn)
  // — tính lại mỗi lần realtime làm mới trang.
  const [pendingCount, checkoutCount] = active
    ? await Promise.all([countPendingItems(restaurant.id), countCheckoutRequests(restaurant.id)])
    : [0, 0];
  const initials = restaurant.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

  return (
    <div className="owner-ui flex min-h-dvh gap-3 lg:p-3">
      <aside className="no-print sticky top-3 hidden h-[calc(100dvh-24px)] w-60 shrink-0 flex-col gap-5 rounded-[22px] bg-paper p-4 ring-1 ring-ink/5 lg:flex">
        <Link href="/owner" className="flex items-center gap-2.5 px-1">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-coral text-white">
            <UtensilsCrossed className="size-[18px]" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold">{restaurant.name}</span>
            <span className="block text-xs text-ink-soft">Quản lý quán</span>
          </span>
        </Link>
        <OwnerSideNav pendingCount={pendingCount} checkoutCount={checkoutCount} />
        <div className="mt-auto space-y-2">
          {active && <OpenToggle isOpen={restaurant.isOpen} variant="card" />}
          <form action={logout}>
            <button className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-ink-soft hover:bg-canvas hover:text-ink">
              <LogOut className="size-4" /> Đăng xuất
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 bg-canvas/90 backdrop-blur lg:static lg:bg-transparent lg:backdrop-blur-none">
          <div className="flex items-center gap-2.5 px-4 py-3 lg:px-2 lg:pt-1">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 lg:hidden">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-coral text-white">
                <UtensilsCrossed className="size-[18px]" />
              </span>
              <h1 className="truncate text-lg font-semibold">{restaurant.name}</h1>
            </div>
            <div className="hidden flex-1 lg:block" />
            {active && (
              <div className="lg:hidden">
                <OpenToggle isOpen={restaurant.isOpen} />
              </div>
            )}
            {active && <OwnerLive />}
            <span aria-hidden title={restaurant.name} className="hidden size-10 place-items-center rounded-xl bg-sun text-sm font-bold text-[#633806] sm:grid">
              {initials || "Q"}
            </span>
          </div>
        </header>

        {!active && (
          <div className="mx-4 mb-3 flex items-start gap-3 rounded-2xl bg-[#faeeda] px-4 py-3 text-[#633806] lg:mx-2" role="status">
            <Clock4 className="mt-0.5 size-5 shrink-0" />
            <p className="font-medium">
              {restaurant.status === "PENDING"
                ? "Quán đang chờ quản trị viên duyệt. Trong lúc chờ, bạn cứ setup menu, bàn và tài khoản ngân hàng trước nha! "
                : "Quán đang bị tạm khóa. Liên hệ quản trị viên để biết thêm. "}
              <Link href="/owner/menu" className="font-semibold underline underline-offset-4">
                Setup menu
              </Link>
            </p>
          </div>
        )}

        <main className="flex-1 px-4 pt-1 pb-28 lg:px-2 lg:pb-6">{children}</main>
      </div>

      <OwnerBottomNav pendingCount={pendingCount} checkoutCount={checkoutCount} />
      {active && <PushAutoSync />}
    </div>
  );
}
