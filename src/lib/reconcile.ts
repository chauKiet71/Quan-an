/**
 * Đối soát doanh thu cuối ngày.
 *
 * Tiền mặt — két phải có:
 *   tiền mặt dự kiến = tiền thối đầu ngày + doanh thu tiền mặt − chi tiền mặt trong ngày
 *   (tiền khách đưa dư rồi thối lại không ảnh hưởng: két chỉ tăng đúng bằng tổng hóa đơn)
 *   chênh lệch tiền mặt = tiền đếm thực tế − tiền mặt dự kiến   (< 0 là THIẾU)
 *   tiền nộp về         = tiền đếm thực tế − tiền thối để lại cho ngày mai
 *
 * Chuyển khoản — tài khoản phải nhận:
 *   chênh lệch CK = tổng tiền app ngân hàng báo nhận trong ngày − doanh thu chuyển khoản
 *
 * Mọi số tiền là VND nguyên.
 */

export const TZ = "Asia/Ho_Chi_Minh";
const VN_OFFSET_MS = 7 * 60 * 60 * 1000; // Việt Nam không có giờ mùa hè

export type ReconcileInput = {
  openingFloat: number;
  cashSales: number;
  cashExpenses: number;
  countedCash: number;
  transferSales: number;
  bankReceived: number;
  /** Tiền thối để lại trong két cho ngày mai (mặc định = tiền thối đầu ngày). */
  nextFloat?: number;
};

export type DiffState = "MATCH" | "SHORT" | "OVER";

export function diffState(diff: number): DiffState {
  return diff === 0 ? "MATCH" : diff < 0 ? "SHORT" : "OVER";
}

export function reconcile(i: ReconcileInput) {
  const expectedCash = i.openingFloat + i.cashSales - i.cashExpenses;
  const cashDiff = i.countedCash - expectedCash;
  const transferDiff = i.bankReceived - i.transferSales;
  const nextFloat = i.nextFloat ?? i.openingFloat;
  return {
    expectedCash,
    cashDiff,
    cashState: diffState(cashDiff),
    transferDiff,
    transferState: diffState(transferDiff),
    totalSales: i.cashSales + i.transferSales,
    /** Thất thoát = phần thiếu (không bù trừ phần dư giữa tiền mặt và chuyển khoản). */
    loss: Math.min(0, cashDiff) + Math.min(0, transferDiff),
    nextFloat,
    handover: i.countedCash - nextFloat,
  };
}

/** "YYYY-MM-DD" theo giờ Việt Nam. */
export function vnDayKey(date: Date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(date);
}

export function isDayKey(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Khoảng thời gian [start, end) của một ngày giờ Việt Nam, dưới dạng Date (UTC). */
export function vnDayRange(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1, d) - VN_OFFSET_MS);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

export function shiftDay(day: string, delta: number) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10);
}
