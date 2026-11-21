"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** "ok" = đã chốt và khớp, "diff" = đã chốt nhưng lệch. Ngày không có = chưa chốt. */
export type DayStatus = "ok" | "diff";

const WEEK = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const pad = (n: number) => String(n).padStart(2, "0");
const key = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/**
 * Lịch chọn ngày đối soát — thay cho ô date mặc định của trình duyệt.
 * Tuần bắt đầu từ Thứ Hai, có chấm trạng thái chốt từng ngày, không chọn được ngày tương lai.
 */
export function DayPicker({ day, max, statuses }: { day: string; max: string; statuses: Record<string, DayStatus> }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [y0, m0] = day.split("-").map(Number);
  const [view, setView] = useState({ y: y0, m: m0 - 1 });
  const box = useRef<HTMLDivElement>(null);

  const [maxY, maxM] = max.split("-").map(Number);
  const atMaxMonth = view.y > maxY || (view.y === maxY && view.m >= maxM - 1);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const shift = (delta: number) =>
    setView((v) => {
      const d = new Date(Date.UTC(v.y, v.m + delta, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });

  const go = (d: string) => {
    setOpen(false);
    router.push(`?day=${d}`);
  };

  // Lưới tối đa 6 tuần, bắt đầu Thứ Hai.
  const first = new Date(Date.UTC(view.y, view.m, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(Date.UTC(view.y, view.m, 1 - lead + i));
    return { key: key(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), date: d.getUTCDate(), inMonth: d.getUTCMonth() === view.m };
  });
  const rows = cells[35].inMonth ? 6 : 5;
  const monthClosed = cells.filter((c) => c.inMonth && statuses[c.key]).length;

  return (
    <div ref={box} className="relative shrink-0">
      <button
        onClick={() => {
          setView({ y: y0, m: m0 - 1 });
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Chọn ngày khác"
        title="Chọn ngày khác"
        className={cn(
          "press grid size-9 place-items-center rounded-xl transition-colors",
          open ? "bg-forest text-white" : "bg-canvas text-ink-soft hover:text-ink",
        )}
      >
        <CalendarDays className="size-4" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Lịch chọn ngày đối soát"
          className="animate-pop-in absolute top-[calc(100%+8px)] right-0 z-40 w-[19.5rem] origin-top-right rounded-[22px] bg-paper p-4 shadow-xl ring-1 ring-ink/5"
        >
          <div className="mb-3 flex items-center gap-1">
            <button
              onClick={() => shift(-1)}
              aria-label="Tháng trước"
              className="grid size-8 place-items-center rounded-lg text-ink-soft hover:bg-canvas hover:text-ink"
            >
              <ChevronLeft className="size-4" />
            </button>
            <div className="flex-1 text-center">
              <p className="text-[15px] font-semibold">
                Tháng {view.m + 1}, {view.y}
              </p>
              <p className="text-xs text-ink-soft">{monthClosed > 0 ? `Đã chốt ${monthClosed} ngày` : "Chưa chốt ngày nào"}</p>
            </div>
            <button
              onClick={() => shift(1)}
              disabled={atMaxMonth}
              aria-label="Tháng sau"
              className="grid size-8 place-items-center rounded-lg text-ink-soft hover:bg-canvas hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight className="size-4" />
            </button>
            <button
              onClick={() => setOpen(false)}
              aria-label="Đóng lịch"
              className="grid size-8 place-items-center rounded-lg text-ink-soft hover:bg-canvas hover:text-ink"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-ink-soft">
            {WEEK.map((w) => (
              <span key={w} className={cn("py-1", w === "CN" && "text-coral")}>
                {w}
              </span>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.slice(0, rows * 7).map((c) => {
              const future = c.key > max;
              const selected = c.key === day;
              const today = c.key === max;
              const st = statuses[c.key];
              return (
                <button
                  key={c.key}
                  disabled={future}
                  onClick={() => go(c.key)}
                  aria-label={`${c.date}/${Number(c.key.slice(5, 7))}${st === "ok" ? ", đã chốt, khớp" : st === "diff" ? ", đã chốt, có lệch" : ""}`}
                  aria-current={selected ? "date" : undefined}
                  className={cn(
                    "relative flex h-10 items-center justify-center rounded-xl text-sm transition-colors",
                    !c.inMonth && "text-ink-soft/40",
                    c.inMonth && !selected && !future && "font-medium hover:bg-canvas",
                    future && "cursor-not-allowed text-ink-soft/30",
                    selected && "bg-forest font-bold text-white",
                    today && !selected && "font-bold text-coral-dark ring-1 ring-coral/50",
                  )}
                >
                  {c.date}
                  {st && (
                    <span
                      className={cn(
                        "absolute bottom-1 size-1 rounded-full",
                        st === "ok" ? (selected ? "bg-lime" : "bg-[#639922]") : selected ? "bg-[#f09595]" : "bg-[#e24b4a]",
                      )}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-3 border-t border-ink/5 pt-3">
            <span className="flex flex-1 gap-3 text-[11px] text-ink-soft">
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-[#639922]" /> Khớp
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-[#e24b4a]" /> Có lệch
              </span>
            </span>
            <button
              onClick={() => go(max)}
              className="press h-8 rounded-lg bg-coral-soft px-3 text-xs font-semibold text-coral-dark hover:bg-coral hover:text-white"
            >
              Hôm nay
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
