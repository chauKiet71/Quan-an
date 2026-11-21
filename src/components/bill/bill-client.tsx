"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, Check, ChefHat, Clock3, HandCoins, Landmark, Loader2, Plus, ReceiptText, Trash2, Wallet } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { StatusChip } from "@/components/ui/status-chip";
import { useToast } from "@/components/ui/toast";
import { useLive } from "@/components/live/live-refresh";
import { PENDING_ORDER_EVENT, readPendingOrder, type QueuedLine } from "@/components/menu/use-order-queue";
import { choosePaymentAction, removeItemAction, requestCheckoutAction, type PaymentChoice } from "@/server/actions/bill";
import { cn, formatVND } from "@/lib/utils";
import type { ItemStatus } from "@/generated/prisma/enums";

export type BillView = {
  code: string;
  status: "OPEN" | "CHECKOUT_REQUESTED" | "PAID" | "CANCELLED";
  total: number;
  paymentMethod: "CASH" | "VIETQR" | null;
  /** Tiền mặt khách đưa — tiền thối = cashTendered - total. */
  cashTendered: number | null;
  rounds: {
    seq: number;
    createdAt: string;
    note: string | null;
    items: {
      id: string;
      name: string;
      quantity: number;
      unitPrice: number;
      note: string | null;
      options: string[];
      status: ItemStatus;
    }[];
  }[];
};

type Patch = { kind: "remove"; id: string } | { kind: "checkout"; choice: PaymentChoice } | { kind: "pay"; choice: PaymentChoice };

const choiceFields = (c: PaymentChoice) => ({
  paymentMethod: c.method,
  cashTendered: c.method === "CASH" ? c.cashTendered : null,
});

/** Áp thay đổi lạc quan lên hóa đơn để màn hình đổi ngay khi bấm. */
function applyPatch(b: BillView | null, p: Patch): BillView | null {
  if (!b) return b;
  switch (p.kind) {
    case "remove": {
      let removed = 0;
      const rounds = b.rounds.map((r) => ({
        ...r,
        items: r.items.map((i) => {
          if (i.id !== p.id || i.status !== "PENDING") return i;
          removed = i.unitPrice * i.quantity;
          return { ...i, status: "CANCELLED" as const };
        }),
      }));
      return { ...b, rounds, total: b.total - removed };
    }
    case "checkout":
      return { ...b, status: "CHECKOUT_REQUESTED", ...choiceFields(p.choice) };
    case "pay":
      return { ...b, ...choiceFields(p.choice) };
  }
}

const btnPrimary =
  "press inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-tomato px-4 text-[15px] font-semibold text-white hover:bg-tomato-dark disabled:bg-ink/15 disabled:text-ink/50";
const btnSoft =
  "press inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-cream px-4 text-[15px] font-semibold text-ink hover:bg-sun/30";

export function BillClient({
  qrToken,
  restaurantName,
  tableName,
  bill: serverBill,
  canTransfer,
}: {
  qrToken: string;
  restaurantName: string;
  tableName: string;
  bill: BillView | null;
  /** Quán đã cài tài khoản nhận chuyển khoản. */
  canTransfer: boolean;
}) {
  const [optimisticBill, patch] = useOptimistic(serverBill, applyPatch);
  // Đang chờ server xác nhận "Tính tiền".
  const syncing = serverBill?.status !== "CHECKOUT_REQUESTED";
  const toast = useToast();
  const connected = useLive(`/api/sse/table/${qrToken}`);
  // Hộp chọn cách trả: "checkout" = chốt hóa đơn, "change" = đổi cách trả sau khi đã chốt.
  const [sheet, setSheet] = useState<"checkout" | "change" | null>(null);
  const [pending, start] = useTransition();
  const [armed, setArmed] = useState<string | null>(null);
  const menuHref = `/t/${qrToken}`;

  // Món khách vừa gọi nhưng còn đang gửi ở nền (đọc từ hàng chờ của trang menu) → hiện ngay là "Đang gửi".
  const [queued, setQueued] = useState<QueuedLine[]>([]);
  const [awaitingServer, setAwaitingServer] = useState(false);
  useEffect(() => {
    let fallback: ReturnType<typeof setTimeout> | undefined;
    const sync = () => {
      const lines = readPendingOrder(qrToken);
      clearTimeout(fallback);
      if (lines.length > 0) {
        setQueued(lines);
        setAwaitingServer(false);
      } else {
        // Hàng chờ vừa gửi xong: giữ hiển thị tới khi server trả hóa đơn mới (tránh món "biến mất" chốc lát).
        setAwaitingServer(true);
        fallback = setTimeout(() => setQueued([]), 8000);
      }
    };
    sync();
    window.addEventListener(PENDING_ORDER_EVENT, sync);
    return () => {
      clearTimeout(fallback);
      window.removeEventListener(PENDING_ORDER_EVENT, sync);
    };
  }, [qrToken]);
  // Server trả hóa đơn mới (đã có món vừa gửi) → bỏ phần "Đang gửi".
  const [prevServerBill, setPrevServerBill] = useState(serverBill);
  if (prevServerBill !== serverBill) {
    setPrevServerBill(serverBill);
    if (awaitingServer) {
      setQueued([]);
      setAwaitingServer(false);
    }
  }

  const header = (
    <header className="sticky top-0 z-30 bg-cream/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-2xl items-center gap-3 px-4">
        <Link
          href={menuHref}
          prefetch
          aria-label="Về menu"
          className="press grid size-10 shrink-0 place-items-center rounded-full bg-paper text-ink hover:bg-paper/70"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-lg leading-tight font-bold">
            Món đang chọn
            <span className="rounded-full bg-tomato px-2 py-0.5 text-xs font-semibold text-white">{tableName}</span>
          </h1>
          <p className="truncate text-xs text-ink-soft">{restaurantName}</p>
        </div>
        <span
          className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-xs font-medium text-ink-soft"
          title={connected ? "Đang cập nhật trực tiếp" : "Đang kết nối lại…"}
        >
          <span className={cn("size-2 rounded-full", connected ? "bg-[#3fb950]" : "animate-pulse bg-sun")} />
          {connected ? "Trực tiếp" : "Đang nối lại"}
        </span>
      </div>
    </header>
  );

  if (!optimisticBill && queued.length === 0) {
    return (
      <div className="mx-auto min-h-dvh w-full max-w-2xl bg-paper">
        {header}
        <main className="flex flex-col items-center px-6 py-16 text-center">
          <div className="grid size-20 place-items-center rounded-3xl bg-sun/35 text-[#8a6500]">
            <ReceiptText className="size-10" strokeWidth={1.75} />
          </div>
          <h2 className="mt-5 text-xl font-bold">Bàn chưa gọi món nào</h2>
          <p className="mt-1.5 text-sm text-ink-soft">Chọn món trong menu rồi bấm “Thêm” — món sẽ hiện ở đây.</p>
          <Link href={menuHref} prefetch className={cn(btnPrimary, "mt-6 px-8")}>
            Xem menu
          </Link>
        </main>
      </div>
    );
  }

  // Bàn chưa có hóa đơn trên server nhưng đã có món đang gửi → coi như hóa đơn trống đang mở.
  const bill: BillView = optimisticBill ?? {
    code: "",
    status: "OPEN",
    total: 0,
    paymentMethod: null,
    cashTendered: null,
    rounds: [],
  };
  const open = bill.status === "OPEN";
  const all = bill.rounds.flatMap((r) => r.items);
  const queuedTotal = queued.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const grandTotal = bill.total + queuedTotal;
  const counts = {
    PENDING: all.filter((i) => i.status === "PENDING").length + queued.length,
    PREPARING: all.filter((i) => i.status === "PREPARING").length,
    DONE: all.filter((i) => i.status === "DONE").length,
  };

  const remove = (itemId: string) => {
    // Bấm 2 lần để xóa, tránh lỡ tay.
    if (armed !== itemId) {
      setArmed(itemId);
      setTimeout(() => setArmed((a) => (a === itemId ? null : a)), 3000);
      return;
    }
    setArmed(null);
    start(async () => {
      patch({ kind: "remove", id: itemId });
      const res = await removeItemAction(qrToken, itemId);
      if (!res.ok) toast("error", res.error);
    });
  };

  const submitPayment = (choice: PaymentChoice) => {
    const mode = sheet;
    setSheet(null);
    start(async () => {
      if (mode === "checkout") {
        patch({ kind: "checkout", choice });
        const res = await requestCheckoutAction(qrToken, choice);
        if (!res.ok) toast("error", res.error);
        else toast("success", "Đã báo quán tính tiền");
      } else {
        patch({ kind: "pay", choice });
        const res = await choosePaymentAction(qrToken, choice);
        if (!res.ok) toast("error", res.error);
      }
    });
  };

  return (
    <div className="mx-auto min-h-dvh w-full max-w-2xl bg-paper pb-44">
      {header}
      <main className="space-y-4 px-4 pt-4">
        <section className="grid grid-cols-3 gap-2" aria-label="Tóm tắt trạng thái món">
          <Counter icon={<Clock3 className="size-4" />} label="Chờ xác nhận" value={counts.PENDING} cls="bg-sun/30" iconCls="bg-sun text-ink" />
          <Counter icon={<ChefHat className="size-4" />} label="Đang làm" value={counts.PREPARING} cls="bg-grape/25" iconCls="bg-grape text-ink" />
          <Counter
            icon={<Check className="size-4" strokeWidth={2.5} />}
            label="Đã xong"
            value={counts.DONE}
            cls="bg-lime/40"
            iconCls="bg-lime text-ink"
          />
        </section>

        {!open && <PaymentPanel bill={bill} onChange={() => setSheet("change")} syncing={syncing || pending} />}

        {bill.rounds.map((round) => (
          <section key={round.seq} className="overflow-hidden rounded-2xl border border-ink/10">
            <div className="flex items-center justify-between bg-cream/60 px-4 py-2.5">
              <h2 className="text-[15px] font-bold">Đợt {round.seq}</h2>
              <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-medium text-ink-soft">
                {new Date(round.createdAt).toLocaleTimeString("vi-VN", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            {round.note && <p className="border-b border-ink/5 px-4 py-2 text-sm text-ink-soft italic">“{round.note}”</p>}
            <ul className="divide-y divide-ink/5">
              {round.items.map((item) => {
                const cancelled = item.status === "CANCELLED";
                const deletable = open && item.status === "PENDING";
                const isArmed = armed === item.id;
                return (
                  <li key={item.id} className={cn("flex items-start gap-3 px-4 py-3", cancelled && "opacity-55")}>
                    <span className="mt-0.5 grid h-7 min-w-7 shrink-0 place-items-center rounded-lg bg-tomato/10 px-1.5 text-sm font-bold text-tomato-dark">
                      {item.quantity}×
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <p className={cn("leading-snug font-semibold", cancelled && "line-through")}>{item.name}</p>
                        <span className={cn("shrink-0 text-sm font-semibold", cancelled && "line-through")}>
                          {formatVND(item.unitPrice * item.quantity)}
                        </span>
                      </div>
                      {item.options.length > 0 && <p className="text-sm text-ink-soft">{item.options.join(" · ")}</p>}
                      {item.note && <p className="text-sm text-ink-soft italic">“{item.note}”</p>}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <StatusChip plain status={item.status} />
                        {deletable && (
                          <button
                            onClick={() => remove(item.id)}
                            disabled={pending}
                            aria-label={isArmed ? `Bấm lần nữa để xóa ${item.name}` : `Xóa ${item.name}`}
                            className={cn(
                              "press flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors",
                              isArmed ? "bg-tomato text-white" : "text-ink/50 hover:bg-ink/5 hover:text-ink",
                            )}
                          >
                            <Trash2 className="size-3.5" />
                            {isArmed ? "Bấm lần nữa để xóa" : "Xóa"}
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        {queued.length > 0 && (
          <section className="overflow-hidden rounded-2xl border border-dashed border-tomato/40" aria-live="polite">
            <div className="flex items-center justify-between bg-tomato/[0.06] px-4 py-2.5">
              <h2 className="text-[15px] font-bold">Đợt mới</h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-tomato-dark">
                <Loader2 className="size-3.5 animate-spin" /> Đang gửi cho quán
              </span>
            </div>
            <ul className="divide-y divide-ink/5">
              {queued.map((l) => (
                <li key={l.key} className="flex items-start gap-3 px-4 py-3">
                  <span className="mt-0.5 grid h-7 min-w-7 shrink-0 place-items-center rounded-lg bg-tomato/10 px-1.5 text-sm font-bold text-tomato-dark">
                    {l.quantity}×
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <p className="leading-snug font-semibold">{l.name}</p>
                      <span className="shrink-0 text-sm font-semibold">{formatVND(l.unitPrice * l.quantity)}</span>
                    </div>
                    {l.note && <p className="text-sm text-ink-soft italic">“{l.note}”</p>}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-2xl rounded-t-3xl bg-paper px-4 pt-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(22,19,15,0.08)]">
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-sm text-ink-soft">Tổng cộng</span>
          <span className="text-2xl font-bold text-tomato-dark">{formatVND(grandTotal)}</span>
        </div>
        {open ? (
          <div className="grid grid-cols-2 gap-3">
            <Link href={menuHref} prefetch className={btnSoft}>
              <Plus className="size-5" /> Gọi thêm
            </Link>
            <button type="button" className={btnPrimary} onClick={() => setSheet("checkout")} disabled={grandTotal === 0 || queued.length > 0}>
              {queued.length > 0 ? <Loader2 className="size-5 animate-spin" /> : <Wallet className="size-5" />}
              {queued.length > 0 ? "Đang gửi…" : "Tính tiền"}
            </button>
          </div>
        ) : (
          <p className="flex items-center justify-center gap-2 rounded-xl bg-lime/40 px-4 py-3 text-sm font-semibold text-[#3b6d11]">
            <Check className="size-4" strokeWidth={2.5} /> Đã gửi yêu cầu tính tiền
          </p>
        )}
      </div>

      <PaymentSheet
        mode={sheet}
        onClose={() => setSheet(null)}
        total={bill.total}
        canTransfer={canTransfer}
        current={bill.paymentMethod ? { method: bill.paymentMethod, cashTendered: bill.cashTendered } : null}
        pending={pending}
        onSubmit={submitPayment}
      />
    </div>
  );
}

function Counter({ icon, label, value, cls, iconCls }: { icon: React.ReactNode; label: string; value: number; cls: string; iconCls: string }) {
  return (
    <div className={cn("rounded-2xl px-3 py-2.5", cls)}>
      <span className={cn("grid size-7 place-items-center rounded-full", iconCls)}>{icon}</span>
      <p className="mt-1.5 text-2xl leading-none font-bold">{value}</p>
      <p className="mt-1 text-[11px] leading-tight text-ink-soft sm:text-xs">{label}</p>
    </div>
  );
}

function PaymentPanel({ bill, onChange, syncing }: { bill: BillView; onChange: () => void; syncing: boolean }) {
  const cash = bill.paymentMethod === "CASH";
  const change = cash && bill.cashTendered != null ? bill.cashTendered - bill.total : null;
  return (
    <section className="overflow-hidden rounded-2xl border border-ink/10">
      <div className="bg-tomato px-5 py-4 text-white">
        <p className="text-sm text-white/85">Đang chờ quán ra thu tiền</p>
        <p className="text-3xl font-bold">{formatVND(bill.total)}</p>
        <p className="text-xs text-white/75">Mã hóa đơn #{bill.code}</p>
      </div>
      <div className="space-y-4 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-semibold">
            {cash ? <Banknote className="size-5 text-tomato" /> : <Landmark className="size-5 text-tomato" />}
            {cash ? "Trả tiền mặt" : bill.paymentMethod === "VIETQR" ? "Trả chuyển khoản" : "Chưa chọn cách trả"}
          </p>
          <button
            type="button"
            onClick={onChange}
            disabled={syncing}
            className="press rounded-full bg-cream px-3 py-1.5 text-sm font-semibold hover:bg-sun/30 disabled:opacity-40"
          >
            {bill.paymentMethod ? "Đổi cách trả" : "Chọn cách trả"}
          </button>
        </div>

        {cash && bill.cashTendered != null && (
          <div className="space-y-1.5 rounded-xl bg-sun/25 px-4 py-3 text-sm">
            <dl className="space-y-1">
              <Row k="Bạn đưa" v={formatVND(bill.cashTendered)} />
              <Row k="Quán thối lại" v={formatVND(Math.max(0, change ?? 0))} />
            </dl>
            <p className="flex items-center gap-2 pt-1 font-semibold">
              <HandCoins className="size-5 shrink-0" />
              {change && change > 0 ? "Nhân viên sẽ mang tiền thối ra cho bạn" : "Nhân viên sẽ ra thu tiền ngay nha!"}
            </p>
          </div>
        )}

        {syncing && (
          <p className="flex items-center gap-2 text-sm text-ink-soft">
            <Loader2 className="size-4 animate-spin" /> Đang báo quán…
          </p>
        )}
        {bill.paymentMethod === "VIETQR" && !syncing && (
          <p className="flex items-center gap-2 rounded-xl bg-sky/20 px-4 py-3 text-sm font-semibold">
            <Landmark className="size-5 shrink-0" />
            Đã báo quán — nhân viên sẽ mang mã chuyển khoản ra cho bạn.
          </p>
        )}
      </div>
    </section>
  );
}

/** Mệnh giá gợi ý: làm tròn tổng lên các mốc tiền phổ biến (VD 230k → 250k, 300k, 500k). */
function cashSuggestions(total: number) {
  const out = new Set<number>();
  for (const step of [10_000, 50_000, 100_000, 500_000]) {
    const v = Math.ceil(total / step) * step;
    if (v > total) out.add(v);
  }
  return [...out].sort((a, b) => a - b).slice(0, 3);
}

const parseMoney = (s: string) => {
  const digits = s.replace(/\D/g, "").slice(0, 9); // tối đa 999.999.999đ
  return digits ? Number(digits) : null;
};

function PaymentSheet({
  mode,
  onClose,
  total,
  canTransfer,
  current,
  pending,
  onSubmit,
}: {
  mode: "checkout" | "change" | null;
  onClose: () => void;
  total: number;
  canTransfer: boolean;
  current: { method: "CASH" | "VIETQR"; cashTendered: number | null } | null;
  pending: boolean;
  onSubmit: (c: PaymentChoice) => void;
}) {
  const [method, setMethod] = useState<"CASH" | "VIETQR" | null>(null);
  const [cash, setCash] = useState<number | null>(null);
  // Mỗi lần mở hộp: điền lại lựa chọn đang có.
  const [prevMode, setPrevMode] = useState(mode);
  if (prevMode !== mode) {
    setPrevMode(mode);
    if (mode) {
      setMethod(current?.method ?? null);
      setCash(current?.cashTendered ?? null);
    }
  }

  const change = cash != null ? cash - total : null;
  const cashOk = cash != null && cash >= total;
  const ready = method === "VIETQR" ? canTransfer : method === "CASH" && cashOk;
  const checkout = mode === "checkout";

  const submit = () => {
    if (!ready || !method) return;
    onSubmit(method === "CASH" ? { method, cashTendered: cash! } : { method: "VIETQR" });
  };

  return (
    <Sheet
      plain
      open={mode !== null}
      onClose={onClose}
      title={checkout ? "Chốt hóa đơn?" : "Đổi cách trả"}
      footer={
        checkout ? (
          // Chốt hóa đơn: chưa chọn xong cách trả thì không hiện nút; đóng hộp bằng nút X
          ready ? (
            <button type="button" className={cn(btnPrimary, "w-full")} onClick={submit} disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Tính tiền
            </button>
          ) : undefined
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <button type="button" className={btnSoft} onClick={onClose}>
              Thôi
            </button>
            <button type="button" className={btnPrimary} onClick={submit} disabled={!ready || pending}>
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {!method ? "Chọn cách trả" : method === "CASH" && !cashOk ? "Nhập số tiền" : "Cập nhật"}
            </button>
          </div>
        )
      }
    >
      <div className="space-y-4 pb-2">
        <div className="flex items-baseline justify-between rounded-2xl bg-tomato/10 px-4 py-3">
          <span className="text-sm font-semibold text-tomato-dark">Tổng</span>
          <span className="text-2xl font-bold text-tomato-dark">{formatVND(total)}</span>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold">Bạn muốn trả bằng gì?</p>
          <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Cách trả">
            <PayOption active={method === "CASH"} onClick={() => setMethod("CASH")} icon={<Banknote className="size-6" />} label="Tiền mặt" />
            <PayOption
              active={method === "VIETQR"}
              onClick={() => setMethod("VIETQR")}
              disabled={!canTransfer}
              icon={<Landmark className="size-6" />}
              label="Chuyển khoản"
            />
          </div>
          {!canTransfer && <p className="mt-2 text-xs text-ink-soft">Quán chưa bật nhận chuyển khoản.</p>}
        </div>

        {method === "CASH" && (
          <div>
            <label htmlFor="cash-tendered" className="mb-2 block text-sm font-semibold">
              Số tiền bạn đưa quán
            </label>
            <div className="relative">
              <input
                id="cash-tendered"
                inputMode="numeric"
                autoComplete="off"
                value={cash != null ? cash.toLocaleString("vi-VN") : ""}
                onChange={(e) => setCash(parseMoney(e.target.value))}
                onKeyDown={(e) => e.key === "Enter" && submit()}
                placeholder={total.toLocaleString("vi-VN")}
                aria-invalid={cash != null && !cashOk}
                className={cn(
                  "h-12 w-full rounded-xl border px-3.5 pr-9 text-lg font-semibold placeholder:font-normal placeholder:text-ink/30 focus:outline-none",
                  cash != null && !cashOk ? "border-tomato" : "border-ink/10 focus:border-tomato",
                )}
              />
              <span className="absolute top-1/2 right-3.5 -translate-y-1/2 text-ink/45">đ</span>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {[total, ...cashSuggestions(total)].map((v, i) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setCash(v)}
                  aria-pressed={cash === v}
                  className={cn(
                    "press rounded-full px-1 py-1.5 text-[13px] font-semibold transition-colors",
                    cash === v ? "bg-tomato text-white" : "bg-cream hover:bg-sun/30",
                  )}
                >
                  {i === 0 ? "Đủ tiền" : formatVND(v)}
                </button>
              ))}
            </div>
            {/* Đưa vừa đủ (vd. bấm "Đủ tiền") thì không cần báo gì thêm */}
            {change != null && change !== 0 && (
              <div
                className={cn(
                  "mt-3 flex items-baseline justify-between rounded-xl px-4 py-3",
                  cashOk ? "bg-lime/40 text-[#3b6d11]" : "bg-tomato/10 text-tomato-dark",
                )}
                aria-live="polite"
              >
                <span className="text-sm font-semibold">{cashOk ? "Quán thối lại" : "Còn thiếu"}</span>
                <span className="text-xl font-bold">{formatVND(Math.abs(change))}</span>
              </div>
            )}
          </div>
        )}

        {method === "VIETQR" && (
          <p className="rounded-xl bg-sky/20 px-4 py-3 text-sm text-ink-soft">
            Quán sẽ được báo — nhân viên mang mã chuyển khoản đúng <b className="text-ink">{formatVND(total)}</b> ra cho bạn.
          </p>
        )}
      </div>
    </Sheet>
  );
}

function PayOption({
  active,
  onClick,
  disabled,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      onClick={onClick}
      disabled={disabled}
      aria-checked={active}
      className={cn(
        "press flex h-20 flex-col items-center justify-center gap-1 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-40",
        active ? "border-tomato bg-tomato/[0.07] text-tomato-dark" : "border-ink/10 hover:border-ink/25",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-ink-soft">{k}</dt>
      <dd className="text-right font-semibold">{v}</dd>
    </div>
  );
}
