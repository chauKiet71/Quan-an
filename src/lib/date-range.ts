/**
 * Khoảng ngày cho bộ lọc thời gian (theo giờ Việt Nam).
 * Mọi ngày đều ở dạng chuỗi "YYYY-MM-DD"; hàm thuần, dùng được cả server lẫn client.
 */
import { isDayKey, shiftDay } from "@/lib/reconcile";

export type DayRange = { from: string; to: string };

/** Giới hạn độ dài khoảng lọc để truy vấn và biểu đồ không quá nặng. */
export const MAX_RANGE_DAYS = 366;

export type PresetKey =
  | "today"
  | "yesterday"
  | "todayAndYesterday"
  | "last7"
  | "last14"
  | "last28"
  | "last30"
  | "thisWeek"
  | "lastWeek"
  | "thisMonth"
  | "lastMonth"
  | "max";

export const PRESETS: { key: PresetKey; label: string }[] = [
  { key: "today", label: "Hôm nay" },
  { key: "yesterday", label: "Hôm qua" },
  { key: "todayAndYesterday", label: "Hôm nay và hôm qua" },
  { key: "last7", label: "7 ngày qua" },
  { key: "last14", label: "14 ngày qua" },
  { key: "last28", label: "28 ngày qua" },
  { key: "last30", label: "30 ngày qua" },
  { key: "thisWeek", label: "Tuần này" },
  { key: "lastWeek", label: "Tuần trước" },
  { key: "thisMonth", label: "Tháng này" },
  { key: "lastMonth", label: "Tháng trước" },
  { key: "max", label: "Tối đa" },
];

export const presetLabel = (key: PresetKey) => PRESETS.find((p) => p.key === key)!.label;

/** Thứ trong tuần của ngày: 0 = Chủ nhật … 6 = Thứ bảy. */
export function weekday(day: string) {
  return new Date(`${day}T00:00:00Z`).getUTCDay();
}

/** Khoảng ngày của một mốc có sẵn. "N ngày qua" tính cả hôm nay; tuần bắt đầu từ thứ Hai. */
export function presetRange(key: PresetKey, today: string): DayRange {
  const lastN = (n: number) => ({ from: shiftDay(today, -(n - 1)), to: today });
  const weekStart = shiftDay(today, -((weekday(today) + 6) % 7));
  const monthStart = `${today.slice(0, 8)}01`;
  switch (key) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const y = shiftDay(today, -1);
      return { from: y, to: y };
    }
    case "todayAndYesterday":
      return lastN(2);
    case "last7":
      return lastN(7);
    case "last14":
      return lastN(14);
    case "last28":
      return lastN(28);
    case "last30":
      return lastN(30);
    case "thisWeek":
      return { from: weekStart, to: today };
    case "lastWeek":
      return { from: shiftDay(weekStart, -7), to: shiftDay(weekStart, -1) };
    case "thisMonth":
      return { from: monthStart, to: today };
    case "lastMonth": {
      const end = shiftDay(monthStart, -1);
      return { from: `${end.slice(0, 8)}01`, to: end };
    }
    case "max":
      // Dài nhất được phép xem một lần
      return lastN(MAX_RANGE_DAYS);
  }
}

/** Kỳ so sánh: kỳ liền trước cùng độ dài, hoặc cùng kỳ năm trước. */
export type CompareKind = "prev" | "year";

export const COMPARE_OPTIONS: { key: CompareKind; label: string }[] = [
  { key: "prev", label: "Kỳ trước" },
  { key: "year", label: "Cùng kỳ năm trước" },
];

export function parseCompare(s: string | undefined): CompareKind | null {
  return s === "prev" || s === "year" ? s : null;
}

/** Lùi một năm; 29/2 thành 28/2. */
function shiftYear(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y - 1, m, 0)).getUTCDate();
  return `${y - 1}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

export function compareRange(range: DayRange, kind: CompareKind): DayRange {
  if (kind === "year") return { from: shiftYear(range.from), to: shiftYear(range.to) };
  const n = rangeLength(range);
  return { from: shiftDay(range.from, -n), to: shiftDay(range.from, -1) };
}

export function sameRange(a: DayRange, b: DayRange) {
  return a.from === b.from && a.to === b.to;
}

/** Mốc có sẵn trùng với khoảng ngày (ưu tiên theo thứ tự trong PRESETS), không có thì null. */
export function matchPreset(range: DayRange, today: string, keys: PresetKey[] = PRESETS.map((p) => p.key)): PresetKey | null {
  return keys.find((k) => sameRange(presetRange(k, today), range)) ?? null;
}

/** Số ngày trong khoảng, tính cả hai đầu. */
export function rangeLength({ from, to }: DayRange) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

export function eachDay(range: DayRange): string[] {
  return Array.from({ length: rangeLength(range) }, (_, k) => shiftDay(range.from, k));
}

/** Đọc khoảng ngày từ URL; sai định dạng, ở tương lai, ngược chiều hay quá dài thì dùng mốc mặc định. */
export function parseRange(from: string | undefined, to: string | undefined, today: string, fallback: PresetKey): DayRange {
  if (!from || !to || !isDayKey(from) || !isDayKey(to)) return presetRange(fallback, today);
  if (from > to || to > today) return presetRange(fallback, today);
  const range = { from, to };
  return rangeLength(range) > MAX_RANGE_DAYS ? presetRange(fallback, today) : range;
}

/** "21 Tháng 11, 2026" */
export function formatDay(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} Tháng ${m}, ${y}`;
}

/** "15 – 21 Tháng 11, 2026", "28 Tháng 10 – 3 Tháng 11, 2026", "21 Tháng 11, 2026". */
export function formatRange({ from, to }: DayRange) {
  if (from === to) return formatDay(from);
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  if (fy !== ty) return `${formatDay(from)} – ${formatDay(to)}`;
  if (fm !== tm) return `${fd} Tháng ${fm} – ${td} Tháng ${tm}, ${ty}`;
  return `${fd} – ${td} Tháng ${tm}, ${ty}`;
}

/** Nhãn trên nút lọc: "Hôm nay: 21 Tháng 11, 2026" hoặc chỉ khoảng ngày nếu là khoảng tùy chọn. */
export function rangeLabel(range: DayRange, today: string, keys?: PresetKey[]) {
  const preset = matchPreset(range, today, keys);
  const text = formatRange(range);
  return preset ? `${presetLabel(preset)}: ${text}` : text;
}
