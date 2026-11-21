"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import {
  COMPARE_OPTIONS,
  MAX_RANGE_DAYS,
  PRESETS,
  compareRange,
  formatDay,
  matchPreset,
  presetLabel,
  presetRange,
  rangeLabel,
  rangeLength,
  weekday,
  type CompareKind,
  type DayRange,
  type PresetKey,
} from "@/lib/date-range";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const SINGLE_PRESETS: PresetKey[] = ["today", "yesterday"];
const RECENT_MAX = 3;

/** "YYYY-MM" cộng/trừ n tháng. */
function addMonths(month: string, n: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function daysInMonth(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const isWide = () => window.matchMedia("(min-width: 640px)").matches;

/**
 * Tháng của lịch bên trái (giống mẫu: tháng của ngày cuối khoảng ở bên trái, tháng sau ở bên phải).
 * Khoảng trải qua 2 tháng liền nhau thì trái là tháng bắt đầu để thấy trọn khoảng.
 */
function leftMonthFor(range: DayRange, twoMonths: boolean) {
  const end = range.to.slice(0, 7);
  const start = range.from.slice(0, 7);
  return twoMonths && start !== end && addMonths(start, 1) === end ? start : end;
}

/** Mốc đã dùng gần đây, lưu trên trình duyệt. */
function readRecent(storageKey: string, allowed: PresetKey[]): PresetKey[] {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(raw) ? raw.filter((k): k is PresetKey => allowed.includes(k)).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

/**
 * Bộ lọc thời gian: nút hiển thị khoảng đang chọn; bấm mở hộp gồm mốc có sẵn (trái), lịch 2 tháng
 * và phần so sánh (phải). Chỉ khi bấm "Cập nhật" mới đổi URL: ?from=&to=[&cmp=], hoặc ?day= ở chế độ một ngày.
 */
export function DateRangeFilter({
  value,
  today,
  mode = "range",
  compare = null,
}: {
  value: DayRange;
  today: string;
  mode?: "range" | "single";
  compare?: CompareKind | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, startTransition] = useTransition();

  const presetKeys = mode === "single" ? SINGLE_PRESETS : PRESETS.map((p) => p.key);
  const presets = PRESETS.filter((p) => presetKeys.includes(p.key));
  const storageKey = `qlo:recent-dates:${mode}`;

  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const [cmp, setCmp] = useState<CompareKind | null>(compare);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState(() => leftMonthFor(value, true));
  const [recent, setRecent] = useState<PresetKey[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);

  const openPanel = () => {
    setDraft(value);
    setCmp(compare);
    setAnchor(null);
    setHover(null);
    setView(leftMonthFor(value, isWide()));
    setRecent(readRecent(storageKey, presetKeys));
    setOpen(true);
  };

  // Đóng khi bấm ra ngoài hoặc nhấn Esc.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Khoảng đang tô trên lịch: khi đang chọn dở thì xem trước tới ô đang trỏ chuột.
  const shown: DayRange = anchor && hover ? (hover < anchor ? { from: hover, to: anchor } : { from: anchor, to: hover }) : draft;
  const tooLong = rangeLength(draft) > MAX_RANGE_DAYS;
  const activePreset = anchor ? null : matchPreset(draft, today, presetKeys);
  const lastMonth = today.slice(0, 7);
  const cmpRange = cmp ? compareRange(draft, cmp) : null;

  const pickDay = (d: string) => {
    if (mode === "single") {
      setDraft({ from: d, to: d });
    } else if (!anchor) {
      setDraft({ from: d, to: d });
      setAnchor(d);
    } else {
      setDraft(d < anchor ? { from: d, to: anchor } : { from: anchor, to: d });
      setAnchor(null);
      setHover(null);
    }
  };

  const pickPreset = (key: PresetKey) => {
    const r = presetRange(key, today);
    setDraft(r);
    setAnchor(null);
    setView(leftMonthFor(r, isWide()));
  };

  const apply = () => {
    const params = new URLSearchParams(searchParams.toString());
    if (mode === "single") {
      params.set("day", draft.from);
      params.delete("from");
      params.delete("to");
    } else {
      params.set("from", draft.from);
      params.set("to", draft.to);
      params.delete("day");
      if (cmp) params.set("cmp", cmp);
      else params.delete("cmp");
    }
    if (activePreset) {
      const next = [activePreset, ...recent.filter((k) => k !== activePreset)].slice(0, RECENT_MAX);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // Trình duyệt chặn lưu trữ thì bỏ qua phần "đã dùng mới đây"
      }
    }
    setOpen(false);
    startTransition(() => router.push(`${pathname}?${params.toString()}`));
  };

  const presetItem = (key: PresetKey, prefix: string) => {
    const on = activePreset === key;
    return (
      <li key={`${prefix}-${key}`} className="shrink-0">
        <button
          type="button"
          role="radio"
          aria-checked={on}
          onClick={() => pickPreset(key)}
          className={cn(
            "flex w-full items-center gap-3 rounded-full px-3 py-2 text-left text-sm whitespace-nowrap transition-colors sm:rounded-lg sm:px-2",
            on ? "bg-forest-soft font-semibold text-forest-2 sm:bg-transparent sm:font-medium sm:text-ink" : "bg-canvas sm:bg-transparent",
            "hover:bg-line sm:hover:bg-canvas",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "hidden size-5 shrink-0 place-items-center rounded-full border-2 transition-colors sm:grid",
              on ? "border-forest-3" : "border-[#c4c8c3]",
            )}
          >
            {on && <span className="size-2.5 rounded-full bg-forest-3" />}
          </span>
          {presetLabel(key)}
        </button>
      </li>
    );
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openPanel())}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="press flex h-11 max-w-full items-center gap-2 rounded-xl border border-line bg-paper px-4 text-sm font-semibold text-ink shadow-[0_1px_2px_rgb(16_24_20/0.05)] hover:bg-canvas"
      >
        {navigating ? (
          <Loader2 className="size-4 shrink-0 animate-spin text-forest-3" aria-hidden />
        ) : (
          <CalendarDays className="size-4 shrink-0 text-ink-soft" aria-hidden />
        )}
        <span className="truncate">{rangeLabel(value, today, presetKeys)}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-ink-soft transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Chọn khoảng thời gian"
          className="absolute top-full right-0 z-40 mt-2 flex w-[min(47rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-paper shadow-[0_30px_60px_-24px_rgb(16_24_20/0.35)] sm:flex-row"
        >
          {/* Mốc có sẵn */}
          <div className="border-b border-line sm:w-56 sm:shrink-0 sm:border-r sm:border-b-0">
            <div className="no-scrollbar overflow-x-auto sm:max-h-[30rem] sm:overflow-x-hidden sm:overflow-y-auto sm:[scrollbar-width:thin] sm:[&::-webkit-scrollbar]:block">
              {recent.length > 0 && (
                <div className="hidden sm:block">
                  <p className="px-4 pt-4 pb-1 text-sm font-bold">Đã dùng mới đây</p>
                  <ul className="flex flex-col px-2" role="radiogroup" aria-label="Mốc đã dùng mới đây">
                    {recent.map((k) => presetItem(k, "recent"))}
                  </ul>
                  <hr className="mx-4 my-2 border-line" />
                </div>
              )}
              <ul
                className={cn("flex gap-1.5 p-3 sm:flex-col sm:gap-0 sm:px-2 sm:pb-3", recent.length > 0 ? "sm:pt-0" : "sm:pt-3")}
                role="radiogroup"
                aria-label="Mốc thời gian"
              >
                {presets.map((p) => presetItem(p.key, "all"))}
              </ul>
            </div>
          </div>

          {/* Lịch + so sánh */}
          <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
            <div className="grid gap-6 sm:grid-cols-2" onMouseLeave={() => setHover(null)}>
              {[0, 1].map((k) => {
                const month = addMonths(view, k);
                return (
                  <div key={k} className={cn(k === 1 && "hidden sm:block")}>
                    <MonthHeader
                      month={month}
                      lastMonth={lastMonth}
                      onPick={(m) => setView(addMonths(m, -k))}
                      // Lịch trái: mũi tên lùi (và tiến trên màn nhỏ). Lịch phải: mũi tên tiến.
                      prev={k === 0 ? () => setView(addMonths(view, -1)) : undefined}
                      next={
                        k === 0
                          ? { onClick: () => setView(addMonths(view, 1)), disabled: view >= lastMonth, className: "sm:hidden" }
                          : { onClick: () => setView(addMonths(view, 1)), disabled: view >= lastMonth }
                      }
                    />
                    <MonthGrid month={month} today={today} range={shown} onPick={pickDay} onHover={anchor ? setHover : undefined} />
                  </div>
                );
              })}
            </div>

            {mode === "range" ? (
              <div className="mt-6 space-y-3 text-sm">
                <label className="inline-flex cursor-pointer items-center gap-2.5 font-medium select-none">
                  <input type="checkbox" checked={!!cmp} onChange={(e) => setCmp(e.target.checked ? "prev" : null)} className="peer sr-only" />
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-5 place-items-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-forest-3/40",
                      cmp ? "border-forest-3 bg-forest-3 text-white" : "border-[#c4c8c3] bg-paper",
                    )}
                  >
                    {cmp && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                  So sánh
                </label>

                <RangeRow
                  swatch="bg-forest-3"
                  select={
                    <select
                      aria-label="Khoảng thời gian"
                      value={activePreset ?? "custom"}
                      onChange={(e) => pickPreset(e.target.value as PresetKey)}
                      className={selectBoxCls}
                    >
                      {presets.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.label}
                        </option>
                      ))}
                      <option value="custom" disabled>
                        Tùy chỉnh
                      </option>
                    </select>
                  }
                  from={formatDay(draft.from)}
                  to={anchor ? "Chọn ngày kết thúc" : formatDay(draft.to)}
                  dim={!!anchor}
                />
                {cmp && cmpRange && (
                  <RangeRow
                    swatch="bg-tomato/70"
                    select={
                      <select aria-label="Kỳ so sánh" value={cmp} onChange={(e) => setCmp(e.target.value as CompareKind)} className={selectBoxCls}>
                        {COMPARE_OPTIONS.map((o) => (
                          <option key={o.key} value={o.key}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    }
                    from={formatDay(cmpRange.from)}
                    to={formatDay(cmpRange.to)}
                  />
                )}
                {tooLong && <p className="text-[13px] font-medium text-[#c2410c]">Chỉ xem được tối đa {MAX_RANGE_DAYS} ngày một lần.</p>}
              </div>
            ) : (
              <div className="mt-6 text-sm">
                <span className="inline-block rounded-lg border border-line px-3 py-2.5 font-medium">{formatDay(draft.from)}</span>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3 sm:mt-auto sm:pt-8">
              <p className="mr-auto text-xs text-ink-soft">Ngày hiển thị theo giờ TP Hồ Chí Minh</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="press h-10 rounded-lg border border-line bg-paper px-4 text-sm font-semibold hover:bg-canvas"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={apply}
                disabled={!!anchor || tooLong}
                className="press h-10 rounded-lg bg-forest px-5 text-sm font-semibold text-white hover:bg-forest-2 disabled:opacity-40"
              >
                Cập nhật
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const selectBoxCls =
  "h-10 w-full min-w-0 cursor-pointer rounded-lg border border-line bg-paper px-3 text-sm font-medium focus:border-forest-3 focus:outline-none sm:w-44";

/** Một hàng: ô màu · chọn mốc · ngày bắt đầu – ngày kết thúc. */
function RangeRow({ swatch, select, from, to, dim }: { swatch: string; select: React.ReactNode; from: string; to: string; dim?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
      <span aria-hidden className={cn("size-4 shrink-0 rounded", swatch)} />
      <div className="min-w-0 flex-1 sm:flex-none">{select}</div>
      <div className="flex w-full min-w-0 items-center gap-1.5 sm:w-auto sm:flex-1">
        <span className="min-w-0 flex-1 truncate rounded-lg border border-line px-3 py-2.5 font-medium">{from}</span>
        <span className="text-ink-soft">–</span>
        <span className={cn("min-w-0 flex-1 truncate rounded-lg border border-line px-3 py-2.5 font-medium", dim && "text-ink-soft")}>{to}</span>
      </div>
    </div>
  );
}

const navCls = "grid size-8 place-items-center rounded-full text-ink hover:bg-canvas disabled:pointer-events-none disabled:opacity-25";

function MonthHeader({
  month,
  lastMonth,
  onPick,
  prev,
  next,
}: {
  month: string;
  lastMonth: string;
  onPick: (month: string) => void;
  prev?: () => void;
  next: { onClick: () => void; disabled: boolean; className?: string };
}) {
  const [y, m] = month.split("-").map(Number);
  const maxYear = Number(lastMonth.slice(0, 4));
  const years = Array.from({ length: 6 }, (_, i) => maxYear - 5 + i);
  const setMonth = (mm: number, yy: number) => {
    const key = `${yy}-${String(mm).padStart(2, "0")}`;
    onPick(key > lastMonth ? lastMonth : key);
  };
  const selectCls = "cursor-pointer rounded-md bg-transparent py-1 pr-1 pl-1.5 text-sm font-semibold hover:bg-canvas focus:outline-none";
  return (
    <div className="mb-3 flex items-center gap-1">
      {prev && (
        <button type="button" onClick={prev} aria-label="Tháng trước" className={navCls}>
          <ChevronLeft className="size-[18px]" />
        </button>
      )}
      <div className={cn("flex flex-1 gap-2", prev ? "justify-start pl-1" : "justify-start")}>
        <select aria-label="Tháng" value={m} onChange={(e) => setMonth(Number(e.target.value), y)} className={selectCls}>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i + 1}>
              Tháng {i + 1}
            </option>
          ))}
        </select>
        <select aria-label="Năm" value={y} onChange={(e) => setMonth(m, Number(e.target.value))} className={selectCls}>
          {years.map((yy) => (
            <option key={yy} value={yy}>
              {yy}
            </option>
          ))}
        </select>
      </div>
      <button type="button" onClick={next.onClick} disabled={next.disabled} aria-label="Tháng sau" className={cn(navCls, next.className)}>
        <ChevronRight className="size-[18px]" />
      </button>
    </div>
  );
}

function MonthGrid({
  month,
  today,
  range,
  onPick,
  onHover,
}: {
  month: string;
  today: string;
  range: DayRange;
  onPick: (day: string) => void;
  onHover?: (day: string) => void;
}) {
  const lead = weekday(`${month}-01`);
  const days = Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  return (
    <div className="grid grid-cols-7 gap-y-1 text-center text-sm">
      {WEEKDAYS.map((w) => (
        <span key={w} className="pb-1 text-xs font-medium text-ink-soft">
          {w}
        </span>
      ))}
      {Array.from({ length: lead }, (_, i) => (
        <span key={`b${i}`} />
      ))}
      {days.map((d) => {
        const future = d > today;
        const inRange = d >= range.from && d <= range.to;
        const edge = d === range.from || d === range.to;
        return (
          <div key={d} className={cn("flex h-8 items-center justify-center", inRange && !edge && "bg-forest-soft")}>
            <button
              type="button"
              disabled={future}
              onClick={() => onPick(d)}
              onMouseEnter={onHover ? () => onHover(d) : undefined}
              aria-pressed={edge}
              aria-label={formatDay(d)}
              className={cn(
                "grid h-8 w-full max-w-9 place-items-center rounded-md font-medium transition-colors",
                future ? "text-ink/25" : edge ? "bg-forest text-white" : inRange ? "text-forest-2" : "hover:bg-canvas",
                d === today && !edge && "font-bold text-forest-3",
              )}
            >
              {Number(d.slice(8))}
            </button>
          </div>
        );
      })}
    </div>
  );
}
