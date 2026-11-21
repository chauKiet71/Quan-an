/**
 * Trạng thái bàn — SUY RA từ hóa đơn, không lưu riêng nên không bao giờ lệch:
 *   Có người   = bàn đang có hóa đơn chưa đóng (OPEN hoặc CHECKOUT_REQUESTED)
 *   Đang trống = không có hóa đơn chưa đóng
 *
 * Tự chuyển:
 *   - Khách bấm "Thêm món" lần đầu → mở hóa đơn → Có người
 *   - Quán xác nhận đã thu tiền (PAID) hoặc đóng bàn (CANCELLED) → Đang trống
 */

export type TableStatus = "EMPTY" | "OCCUPIED";

export const TABLE_STATUS_LABEL: Record<TableStatus, string> = {
  EMPTY: "Đang trống",
  OCCUPIED: "Có người",
};

const UNCLOSED = new Set(["OPEN", "CHECKOUT_REQUESTED"]);

export function tableStatusOf(bills: { status: string }[]): TableStatus {
  return bills.some((b) => UNCLOSED.has(b.status)) ? "OCCUPIED" : "EMPTY";
}
