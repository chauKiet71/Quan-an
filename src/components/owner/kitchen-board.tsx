"use client";

import { useOptimistic, useState, useTransition } from "react";
import Link from "next/link";
import { Check, ChefHat, Clock3, Coffee, X } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { setItemStatusAction } from "@/server/actions/owner";
import { cn, timeAgo } from "@/lib/utils";

export type KitchenItemView = {
  id: string;
  billId: string;
  tableName: string;
  seq: number;
  roundNote: string | null;
  name: string;
  quantity: number;
  options: string[];
  note: string | null;
  status: "PENDING" | "PREPARING" | "DONE";
  createdAt: string;
};

const COLUMNS = [
  { status: "PENDING", label: "Chờ nhận", dot: "#ef9f27" },
  { status: "PREPARING", label: "Đang làm", dot: "#7f77dd" },
  { status: "DONE", label: "Đã xong", dot: "#639922" },
] as const;

/** Màu nhãn thời gian chờ: xanh dưới 7 phút, vàng dưới 15 phút, đỏ từ 15 phút. */
const WAIT_OK = "bg-[#eaf3de] text-[#3b6d11]";
const WAIT_MID = "bg-[#faeeda] text-[#854f0b]";
const WAIT_LONG = "bg-[#fcebeb] text-[#a32d2d]";
const WAIT_DONE = "bg-paper text-ink-soft";

type Group = { key: string; billId: string; tableName: string; seq: number; roundNote: string | null; createdAt: string; items: KitchenItemView[] };

function groupItems(items: KitchenItemView[]) {
  const map = new Map<string, Group>();
  for (const it of items) {
    const key = `${it.billId}:${it.seq}`;
    const g = map.get(key) ?? { key, billId: it.billId, tableName: it.tableName, seq: it.seq, roundNote: it.roundNote, createdAt: it.createdAt, items: [] };
    g.items.push(it);
    map.set(key, g);
  }
  return [...map.values()];
}

type Move = { ids: string[]; to: "PREPARING" | "DONE" | "CANCELLED" };

export function KitchenBoard({ items: serverItems }: { items: KitchenItemView[] }) {
  const toast = useToast();
  const [, start] = useTransition();
  const [tab, setTab] = useState<(typeof COLUMNS)[number]["status"]>("PENDING");
  const [armedCancel, setArmedCancel] = useState<string | null>(null);

  // Cập nhật lạc quan: món nhảy cột ngay khi bấm, server xác nhận sau.
  const [items, applyMove] = useOptimistic(serverItems, (state, { ids, to }: Move) =>
    to === "CANCELLED"
      ? state.filter((i) => !ids.includes(i.id))
      : state.map((i) => (ids.includes(i.id) ? { ...i, status: to } : i)),
  );

  const act = (ids: string[], to: Move["to"]) =>
    start(async () => {
      applyMove({ ids, to });
      setArmedCancel(null);
      const res = await setItemStatusAction(ids, to);
      if (!res.ok) toast("error", res.error);
    });

  const cancel = (id: string) => {
    if (armedCancel !== id) {
      setArmedCancel(id);
      setTimeout(() => setArmedCancel((a) => (a === id ? null : a)), 3000);
      return;
    }
    act([id], "CANCELLED");
  };

  const now = new Date();

  return (
    <div>
      {/* Tab trên điện thoại */}
      <div className="mb-4 grid grid-cols-3 gap-1 rounded-2xl bg-paper p-1 ring-1 ring-ink/5 lg:hidden" role="tablist">
        {COLUMNS.map((c) => {
          const n = items.filter((i) => i.status === c.status).length;
          const on = tab === c.status;
          return (
            <button
              key={c.status}
              role="tab"
              aria-selected={on}
              onClick={() => setTab(c.status)}
              className={cn(
                "press flex h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors",
                on ? "bg-forest text-white" : "text-ink-soft",
              )}
            >
              <span className="size-2 rounded-full" style={{ background: c.dot }} />
              {c.label}
              <span className={cn("rounded-full px-1.5 text-xs", on ? "bg-white/20" : "bg-canvas")}>{n}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const groups = groupItems(items.filter((i) => i.status === col.status));
          return (
            <section
              key={col.status}
              className={cn("rounded-[22px] bg-paper p-3 ring-1 ring-ink/5 lg:min-h-[60dvh]", tab !== col.status && "hidden lg:block")}
              aria-label={col.label}
            >
              <h3 className="mb-1 hidden items-center gap-2 px-1.5 py-1 font-semibold lg:flex">
                <span className="size-2.5 rounded-full" style={{ background: col.dot }} />
                {col.label}
                <span className="ml-auto rounded-full bg-canvas px-2 text-xs text-ink-soft">{groups.reduce((s, g) => s + g.items.length, 0)}</span>
              </h3>

              {groups.length === 0 && (
                <div className="flex flex-col items-center px-4 py-10 text-center text-ink-soft">
                  <Coffee className="mb-2 size-7" />
                  <p className="font-medium">{col.status === "PENDING" ? "Chưa có món mới" : "Trống"}</p>
                </div>
              )}

              <ul className="space-y-2">
                {groups.map((g) => {
                  const mins = Math.max(0, Math.floor((now.getTime() - new Date(g.createdAt).getTime()) / 60000));
                  const wait = col.status === "DONE" ? WAIT_DONE : mins >= 15 ? WAIT_LONG : mins >= 7 ? WAIT_MID : WAIT_OK;
                  return (
                    <li key={g.key} className="animate-pop-in overflow-hidden rounded-2xl bg-canvas">
                      <div className="flex items-center gap-2 px-3 pt-3 pb-1">
                        <Link href={`/owner/bills/${g.billId}`} className="font-semibold hover:underline">
                          {g.tableName}
                        </Link>
                        <span className="text-xs text-ink-soft">Đợt {g.seq}</span>
                        <span
                          className={cn("ml-auto inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold", wait)}
                          title={timeAgo(new Date(g.createdAt), now)}
                        >
                          <Clock3 className="size-3" />
                          {mins < 1 ? "vừa xong" : `${mins} phút`}
                        </span>
                      </div>
                      {g.roundNote && (
                        <p className="mx-3 mt-1 rounded-xl bg-[#faeeda] px-3 py-1.5 text-sm font-medium text-[#854f0b]">“{g.roundNote}”</p>
                      )}
                      <ul className="px-3 pb-2">
                        {g.items.map((it) => (
                          <li key={it.id} className="flex items-start gap-2.5 border-t border-ink/5 py-2 first:border-t-0">
                            <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-paper text-sm font-bold">{it.quantity}</span>
                            <div className="min-w-0 flex-1">
                              <p className="leading-snug font-semibold">{it.name}</p>
                              {it.options.length > 0 && <p className="text-sm text-ink-soft">{it.options.join(" · ")}</p>}
                              {it.note && (
                                <span className="mt-0.5 inline-flex rounded-full bg-[#faeeda] px-2 py-0.5 text-xs font-semibold text-[#854f0b]">{it.note}</span>
                              )}
                            </div>
                            {col.status !== "DONE" && (
                              <div className="flex shrink-0 gap-1.5">
                                <button
                                  onClick={() => cancel(it.id)}
                                  aria-label={armedCancel === it.id ? `Bấm lần nữa để hủy ${it.name}` : `Hủy ${it.name}`}
                                  className={cn(
                                    "press flex h-9 items-center rounded-xl px-2 text-xs font-semibold transition-colors",
                                    armedCancel === it.id ? "bg-coral text-white" : "bg-paper text-ink-soft hover:text-ink",
                                  )}
                                >
                                  {armedCancel === it.id ? "Hủy?" : <X className="size-4" />}
                                </button>
                                <button
                                  onClick={() => act([it.id], col.status === "PENDING" ? "PREPARING" : "DONE")}
                                  className={cn(
                                    "press h-9 rounded-xl px-3 text-sm font-semibold text-white",
                                    col.status === "PENDING" ? "bg-coral hover:bg-coral-dark" : "bg-forest hover:bg-forest-2",
                                  )}
                                >
                                  {col.status === "PENDING" ? "Nhận làm" : "Xong"}
                                </button>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                      {col.status !== "DONE" && g.items.length > 1 && (
                        <div className="px-3 pb-3">
                          <button
                            onClick={() => act(g.items.map((i) => i.id), col.status === "PENDING" ? "PREPARING" : "DONE")}
                            className="press flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-paper text-sm font-semibold ring-1 ring-ink/5"
                          >
                            {col.status === "PENDING" ? <ChefHat className="size-4" /> : <Check className="size-4" />}
                            {col.status === "PENDING" ? "Nhận làm cả đợt" : "Xong cả đợt"}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
