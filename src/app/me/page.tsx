import type { Metadata } from "next";
import Link from "next/link";
import { LogOut, ReceiptText } from "lucide-react";
import { db } from "@/lib/db";
import { requireRolePage } from "@/lib/auth";
import { logout } from "@/server/actions/auth";
import { Logo } from "@/components/logo";
import { cn, formatVND } from "@/lib/utils";

export const metadata: Metadata = { title: "Lịch sử gọi món" };
export const dynamic = "force-dynamic";

const STATUS = {
  OPEN: { label: "Đang ngồi", cls: "bg-sun" },
  CHECKOUT_REQUESTED: { label: "Chờ tính tiền", cls: "bg-grape" },
  PAID: { label: "Đã thanh toán", cls: "bg-lime" },
  CANCELLED: { label: "Đã đóng", cls: "bg-paper" },
} as const;

export default async function MePage() {
  const user = await requireRolePage("CUSTOMER");
  const bills = await db.bill.findMany({
    where: { rounds: { some: { customerId: user.id } } },
    orderBy: { openedAt: "desc" },
    take: 50,
    include: {
      restaurant: { select: { name: true } },
      table: { select: { name: true, qrToken: true } },
      items: { where: { status: { not: "CANCELLED" } }, select: { quantity: true } },
    },
  });

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b border-line bg-canvas/80 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <Logo />
          <form action={logout} className="ml-auto">
            <button className="press flex h-10 items-center gap-1.5 rounded-full border border-line bg-paper px-4 text-sm font-semibold hover:bg-canvas">
              <LogOut className="size-4" /> Đăng xuất
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <div>
          <h1 className="text-3xl font-extrabold">Hi {user.name.split(" ").pop()}!</h1>
          <p className="text-ink-soft">Những lần bạn đã gọi món khi đăng nhập.</p>
        </div>
        {bills.length === 0 ? (
          <div className="flex flex-col items-center rounded-3xl border border-dashed border-ink/15 bg-paper px-6 py-12 text-center">
            <span className="mb-3 grid size-14 place-items-center rounded-2xl bg-forest-soft text-forest-3"><ReceiptText className="size-7" /></span>
            <p className="font-bold">Chưa có lần gọi món nào</p>
            <p className="text-sm text-ink-soft">Ra quán, quét QR trên bàn là bắt đầu nha.</p>
          </div>
        ) : (
          <ul className="space-y-3">
            {bills.map((b) => {
              const st = STATUS[b.status];
              const live = b.status === "OPEN" || b.status === "CHECKOUT_REQUESTED";
              const body = (
                <div className={cn("pop flex items-center gap-3 rounded-3xl bg-paper p-4", live && "press")}>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-lg font-extrabold">{b.restaurant.name}</p>
                    <p className="text-sm text-ink-soft">
                      {b.table.name} · {b.openedAt.toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })} ·{" "}
                      {b.items.reduce((s, i) => s + i.quantity, 0)} món
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-lg font-extrabold">{formatVND(b.total)}</p>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", st.cls)}>{st.label}</span>
                  </div>
                </div>
              );
              return <li key={b.id}>{live ? <Link href={`/t/${b.table.qrToken}/bill`}>{body}</Link> : body}</li>;
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
