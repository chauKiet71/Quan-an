"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { Lock, Moon, Plus, ReceiptText, Search, X } from "lucide-react";
import { FoodKindIcon, FoodThumb } from "@/components/food-thumb";
import { useToast } from "@/components/ui/toast";
import { useLive } from "@/components/live/live-refresh";
import { cn, formatVND, stripDiacritics } from "@/lib/utils";
import { ItemSheet } from "./item-sheet";
import { useOrderQueue } from "./use-order-queue";
import type { BillSummary, CartLine, CategoryView, MenuItemView } from "./types";

type Props = {
  qrToken: string;
  restaurantName: string;
  tableName: string;
  isOpen: boolean;
  categories: CategoryView[];
  bill: BillSummary;
};

const norm = (s: string) => stripDiacritics(s).toLowerCase();

/** Màu pastel cho ô icon danh mục (nền + chữ), xoay vòng theo thứ tự. */
const CAT_COLORS = [
  "bg-sun/35 text-[#8a6500]",
  "bg-lime/45 text-[#3b6d11]",
  "bg-sky/35 text-[#185fa5]",
  "bg-bubble/35 text-[#993556]",
  "bg-grape/30 text-[#534ab7]",
  "bg-mint/35 text-[#0f6e56]",
];

export function MenuClient({ qrToken, restaurantName, tableName, isOpen, categories, bill }: Props) {
  const toast = useToast();
  useLive(`/api/sse/table/${qrToken}`);

  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeItem, setActiveItem] = useState<MenuItemView | null>(null);

  // Hàng chờ: báo thành công ngay, ~3 giây sau mới gửi xuống DB (gom thành 1 đợt).
  const queue = useOrderQueue(qrToken, (r) => {
    // Gửi xong → tải lại dữ liệu trang đang mở (kể cả khi khách đã chuyển sang hóa đơn).
    if (r.ok) router.refresh();
    if (!r.ok) {
      const names = r.lines.map((l) => l.name).join(", ");
      toast("error", `Chưa gửi được ${names}: ${r.error}`);
    }
  });
  const [activeCat, setActiveCat] = useState(categories[0]?.id);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const locked = bill?.status === "CHECKOUT_REQUESTED";
  const canOrder = isOpen && !locked;

  const filtered = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return categories;
    return categories
      .map((c) => ({ ...c, items: c.items.filter((i) => norm(`${i.name} ${i.description ?? ""}`).includes(q)) }))
      .filter((c) => c.items.length > 0);
  }, [categories, query]);

  /**
   * Bấm "Thêm món" → thành công NGAY trên giao diện (đóng ô chọn món, báo "Đã thêm", số trên
   * "Danh sách đã gọi" tăng liền); món vào hàng chờ và tự gửi xuống DB sau ~3 giây.
   */
  const orderNow = (line: Omit<CartLine, "key">) => {
    const key = queue.add({
      menuItemId: line.menuItemId,
      name: line.name,
      quantity: line.quantity,
      optionIds: line.optionIds,
      note: line.note,
      unitPrice: line.unitPrice,
    });
    setActiveItem(null);
    toast("success", `Đã thêm ${line.quantity} ${line.name}`, {
      label: "Hoàn tác",
      onClick: () => {
        if (!queue.undo(key)) toast("error", "Món đã gửi cho quán — vào Danh sách đã gọi để xóa");
      },
    });
  };

  /**
   * Mở Danh sách đã gọi: chuyển trang NGAY (không đợi gửi). Món đang chờ được gửi ở nền;
   * trang hóa đơn đọc hàng chờ và hiện chúng là "Đang gửi" cho tới khi quán nhận.
   */
  const openList = () => {
    if (queue.pendingCount > 0) void queue.flush();
  };

  const orderedCount = (bill?.activeCount ?? 0) + queue.pendingCount;
  // Tổng tạm tính: hóa đơn hiện tại + món đang chờ gửi (giá client, server tính lại khi gửi).
  const orderedTotal = (bill?.total ?? 0) + queue.pending.reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  const scrollTo = (id: string) => {
    setActiveCat(id);
    sectionRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="mx-auto min-h-dvh w-full max-w-2xl bg-paper pb-28">
      {/* Header nền kem: bàn, tên quán, ô tìm */}
      <header className="bg-cream px-4 pt-4 pb-4">
        <span className="inline-flex rounded-full bg-tomato px-2.5 py-0.5 text-xs font-semibold text-white">{tableName}</span>
        <h1 className="mt-1.5 truncate text-xl font-bold">{restaurantName}</h1>
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink/40" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm món, ví dụ “pho bo”"
            aria-label="Tìm món"
            className="h-11 w-full rounded-xl bg-paper pr-10 pl-10 text-[15px] placeholder:text-ink/40 focus:ring-2 focus:ring-tomato/40 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              aria-label="Xóa tìm kiếm"
              className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-ink/50 hover:bg-ink/5"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </header>

      {/* Danh mục: ô icon màu */}
      {!query && categories.length > 1 && (
        <nav
          className="no-scrollbar sticky top-0 z-30 flex gap-2 overflow-x-auto border-b border-ink/5 bg-paper/95 px-3 pt-3 pb-2 backdrop-blur"
          aria-label="Danh mục"
        >
          {categories.map((c, i) => {
            const on = activeCat === c.id;
            return (
              <button
                key={c.id}
                onClick={() => scrollTo(c.id)}
                aria-current={on || undefined}
                className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1.5"
              >
                <span
                  className={cn(
                    "grid size-12 place-items-center rounded-2xl transition-colors",
                    on ? "bg-tomato text-white" : CAT_COLORS[i % CAT_COLORS.length],
                  )}
                >
                  <FoodKindIcon text={`${c.name} ${c.items.slice(0, 3).map((it) => it.name).join(" ")}`} className="size-6" />
                </span>
                <span className={cn("line-clamp-1 text-xs", on ? "font-semibold text-tomato-dark" : "text-ink-soft")}>{c.name}</span>
              </button>
            );
          })}
        </nav>
      )}

      {(locked || !isOpen) && (
        <div className="px-4 pt-4">
          {locked ? (
            <Notice icon={<Lock className="size-4" />}>
              Bàn đã yêu cầu tính tiền nên không thể thêm món nữa.{" "}
              <Link href={`/t/${qrToken}/bill`} prefetch className="font-semibold text-tomato-dark underline underline-offset-4">
                Xem hóa đơn
              </Link>
            </Notice>
          ) : (
            <Notice icon={<Moon className="size-4" />}>Quán đang tạm nghỉ, bạn xem menu trước nha.</Notice>
          )}
        </div>
      )}

      <div className="px-4">
        {filtered.length === 0 && (
          <p className="py-16 text-center text-sm text-ink/50">Không tìm thấy món nào khớp “{query}”</p>
        )}
        {filtered.map((cat) => (
          <section key={cat.id} ref={(el) => { sectionRefs.current[cat.id] = el; }} className="scroll-mt-28 pt-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-base font-bold">{cat.name}</h2>
              <span className="text-xs text-ink/45">{cat.items.length} món</span>
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {cat.items.map((item) => (
                <li key={item.id}>
                  <MenuCard item={item} disabled={!canOrder} onOpen={() => setActiveItem(item)} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {/* Thanh "Danh sách đã gọi" cố định ở cuối màn hình */}
      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-2xl px-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
        <Link
          href={`/t/${qrToken}/bill`}
          onClick={openList}
          prefetch
          className="press flex items-center justify-between gap-3 rounded-2xl bg-forest py-2.5 pr-2.5 pl-3 text-white shadow-lg shadow-forest/25"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-tomato">
              <ReceiptText className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold">Danh sách đã gọi</span>
              <motion.span key={orderedCount} initial={{ opacity: 0.4 }} animate={{ opacity: 1 }} className="block text-xs text-white/65">
                {orderedCount > 0 ? `${orderedCount} món · ${formatVND(orderedTotal)}` : "Chưa gọi món nào"}
              </motion.span>
            </span>
          </span>
          <span className="shrink-0 rounded-xl bg-lime px-3.5 py-2 text-sm font-semibold text-ink">Xem</span>
        </Link>
      </div>

      <ItemSheet
        item={activeItem}
        onClose={() => setActiveItem(null)}
        onAdd={orderNow}
        blockedReason={!canOrder ? (locked ? "Bàn đã yêu cầu tính tiền" : "Quán đang tạm nghỉ") : null}
      />
    </div>
  );
}

function MenuCard({ item, disabled, onOpen }: { item: MenuItemView; disabled: boolean; onOpen: () => void }) {
  const soldOut = !item.available;
  return (
    <div className={cn("flex h-full flex-col overflow-hidden rounded-2xl border border-ink/10 bg-paper", soldOut && "opacity-55")}>
      <button onClick={onOpen} disabled={soldOut || disabled} aria-label={`Xem ${item.name}`} className="block">
        <FoodThumb
          plain
          name={item.name}
          hint={item.categoryName}
          imageUrl={item.imageUrl}
          className={cn("aspect-[4/3] w-full rounded-none", soldOut && "grayscale")}
        />
      </button>
      <div className="flex flex-1 flex-col px-2.5 pt-2 pb-2.5">
        <button onClick={onOpen} disabled={soldOut || disabled} className="text-left">
          <h3 className="line-clamp-2 text-sm leading-snug font-semibold">{item.name}</h3>
        </button>
        <div className="mt-auto flex items-center justify-between pt-1.5">
          {soldOut ? (
            <span className="text-sm text-ink/50">Hết món</span>
          ) : (
            <>
              <span className="text-sm font-bold text-tomato-dark">{formatVND(item.price)}</span>
              <button
                onClick={onOpen}
                disabled={disabled}
                aria-label={`Thêm ${item.name}`}
                className="press grid size-8 shrink-0 place-items-center rounded-full bg-tomato text-white hover:bg-tomato-dark disabled:bg-ink/15 disabled:text-ink/40"
              >
                <Plus className="size-4" strokeWidth={2.5} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Notice({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl bg-sun/25 px-4 py-3 text-sm text-ink" role="status">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <p>{children}</p>
    </div>
  );
}
