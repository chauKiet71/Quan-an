"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import {
  ChartPie,
  ChefHat,
  Ellipsis,
  ExternalLink,
  Headset,
  House,
  LayoutGrid,
  LogOut,
  Settings,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { logout } from "@/server/actions/auth";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  Icon: LucideIcon;
  /** Các đường dẫn khác cũng tính là "đang ở mục này" (trang con / tab con). */
  also?: string[];
  exact?: boolean;
  badge?: "pending" | "checkout";
  /** Liên kết ra ngoài app (mở tab mới, không bao giờ "đang ở mục này"). */
  external?: boolean;
};

/**
 * Liên hệ hỗ trợ (mặc định Zalo). Đặt NEXT_PUBLIC_SUPPORT_URL trong .env để đổi;
 * Next.js gắn giá trị vào lúc build nên đổi xong phải chạy lại dev/build.
 */
export const SUPPORT_URL = process.env.NEXT_PUBLIC_SUPPORT_URL || "https://zalo.me/0327142982";

export const OWNER_NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Phục vụ",
    items: [
      { href: "/owner", label: "Hôm nay", Icon: House, exact: true },
      { href: "/owner/tables", label: "Bàn", Icon: LayoutGrid, also: ["/owner/bills", "/owner/qr"], badge: "checkout" },
      { href: "/owner/kitchen", label: "Bếp", Icon: ChefHat, badge: "pending" },
    ],
  },
  {
    title: "Quản lý",
    items: [
      { href: "/owner/menu", label: "Thực đơn", Icon: UtensilsCrossed },
      { href: "/owner/reports", label: "Sổ sách", Icon: ChartPie, also: ["/owner/reconcile"] },
      { href: "/owner/settings", label: "Cài đặt", Icon: Settings },
      { href: SUPPORT_URL, label: "Hỗ trợ", Icon: Headset, external: true },
    ],
  },
];

/** Mục ngoài app thì mở tab mới; mục trong app dùng Link để chuyển trang nhanh. */
function NavLink({ item, ...props }: { item: NavItem } & Omit<React.ComponentProps<"a">, "href">) {
  return item.external ? (
    <a href={item.href} target="_blank" rel="noopener noreferrer" {...props} />
  ) : (
    <Link href={item.href} {...props} />
  );
}

function isActive(path: string, item: NavItem) {
  if (item.external) return false;
  if (item.exact) return path === item.href;
  return [item.href, ...(item.also ?? [])].some((p) => path === p || path.startsWith(`${p}/`));
}

type Counts = { pendingCount?: number; checkoutCount?: number };

function badgeOf(item: NavItem, { pendingCount = 0, checkoutCount = 0 }: Counts) {
  if (item.badge === "pending") return { n: pendingCount, text: `${pendingCount} món chờ nhận` };
  if (item.badge === "checkout") return { n: checkoutCount, text: `${checkoutCount} bàn chờ tính tiền` };
  return { n: 0, text: "" };
}

function Badge({ n, text, className }: { n: number; text: string; className?: string }) {
  if (n <= 0) return null;
  return (
    <motion.span
      key={n}
      initial={{ scale: 1.5 }}
      animate={{ scale: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 18 }}
      title={text}
      className={cn("grid h-5 min-w-5 place-items-center rounded-full bg-coral px-1.5 text-[11px] font-bold text-white", className)}
    >
      {n > 99 ? "99+" : n}
    </motion.span>
  );
}

/** Menu dọc trong thẻ nổi bên trái (màn hình lớn). */
export function OwnerSideNav(counts: Counts) {
  const path = usePathname();
  return (
    <nav aria-label="Quản lý quán" className="flex flex-col gap-0.5">
      {OWNER_NAV_GROUPS.map((g, gi) => (
        <div key={g.title} className="flex flex-col gap-0.5">
          <p className={cn("mb-1 px-3 text-xs font-semibold text-ink-soft", gi > 0 && "mt-4")}>{g.title}</p>
          {g.items.map((item) => {
            const active = isActive(path, item);
            const b = badgeOf(item, counts);
            return (
              <NavLink
                key={item.href}
                item={item}
                aria-current={active ? "page" : undefined}
                aria-label={b.n > 0 ? `${item.label} — ${b.text}` : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors",
                  active ? "bg-forest text-white" : "text-ink-soft hover:bg-canvas hover:text-ink",
                )}
              >
                <item.Icon className="size-[18px]" />
                {item.label}
                {item.external && <ExternalLink className="ml-auto size-3.5 opacity-50" aria-hidden />}
                <Badge n={b.n} text={b.text} className="ml-auto" />
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** Thanh điều hướng nổi dưới đáy màn hình (điện thoại / máy tính bảng). */
export function OwnerBottomNav(counts: Counts) {
  const path = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const main = OWNER_NAV_GROUPS[0].items;
  const extra = OWNER_NAV_GROUPS[1].items;
  const extraActive = extra.some((i) => isActive(path, i));

  // eslint-disable-next-line react-hooks/set-state-in-effect -- đóng menu "Thêm" khi chuyển trang
  useEffect(() => setMoreOpen(false), [path]);
  useEffect(() => {
    if (!moreOpen) return;
    const close = (e: PointerEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    window.addEventListener("pointerdown", close);
    return () => window.removeEventListener("pointerdown", close);
  }, [moreOpen]);

  const cell = (active: boolean) =>
    cn(
      "relative flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium transition-colors",
      active ? "bg-coral text-white" : "text-forest-soft/80 hover:text-white",
    );

  return (
    <nav
      aria-label="Quản lý quán"
      className="no-print fixed inset-x-3 bottom-3 z-40 flex items-center gap-1 rounded-full bg-forest p-1.5 shadow-lg shadow-forest/25 lg:hidden"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      {main.map((item) => {
        const active = isActive(path, item);
        const b = badgeOf(item, counts);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            aria-label={b.n > 0 ? `${item.label} — ${b.text}` : undefined}
            className={cell(active)}
          >
            <item.Icon className="size-5" />
            {item.label}
            <Badge n={b.n} text={b.text} className="absolute top-0.5 right-[calc(50%-24px)] ring-2 ring-forest" />
          </Link>
        );
      })}
      <div ref={moreRef} className="relative flex flex-1">
        <button onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen} aria-haspopup="menu" className={cell(extraActive || moreOpen)}>
          <Ellipsis className="size-5" />
          Thêm
        </button>
        {moreOpen && (
          <div role="menu" className="absolute right-0 bottom-[calc(100%+10px)] w-52 rounded-2xl bg-paper p-1.5 shadow-xl ring-1 ring-ink/5">
            {extra.map((item) => (
              <NavLink
                key={item.href}
                item={item}
                role="menuitem"
                className={cn(
                  "flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium",
                  isActive(path, item) ? "bg-forest-soft text-forest-2" : "hover:bg-canvas",
                )}
              >
                <item.Icon className="size-[18px]" />
                {item.label}
                {item.external && <ExternalLink className="ml-auto size-3.5 opacity-50" aria-hidden />}
              </NavLink>
            ))}
            <form action={logout} className="mt-1 border-t border-ink/5 pt-1">
              <button role="menuitem" className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-ink-soft hover:bg-canvas">
                <LogOut className="size-[18px]" /> Đăng xuất
              </button>
            </form>
          </div>
        )}
      </div>
    </nav>
  );
}

export const TABLE_TABS = [
  { href: "/owner/tables", label: "Sơ đồ bàn" },
  { href: "/owner/qr", label: "Mã QR bàn" },
];
export const BOOKS_TABS = [
  { href: "/owner/reports", label: "Doanh thu" },
  { href: "/owner/reconcile", label: "Đối soát tiền" },
];

/** Tab con trong một mục (vd. Thực đơn | QR bàn, Doanh thu | Đối soát). */
export function OwnerSubTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Mục con" className="mb-5 inline-flex gap-1 rounded-2xl bg-paper p-1 ring-1 ring-ink/5">
      {tabs.map((t) => {
        const active = path === t.href || path.startsWith(`${t.href}/`);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-9 items-center rounded-xl px-4 text-sm font-semibold transition-colors",
              active ? "bg-forest text-white" : "text-ink-soft hover:bg-canvas hover:text-ink",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
