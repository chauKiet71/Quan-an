/**
 * Gom món cho hóa đơn in: món giống hệt nhau (cùng tên, tùy chọn, đơn giá, ghi chú) ở nhiều đợt
 * được cộng dồn số lượng; món đã hủy không in.
 */

export type ReceiptSourceItem = {
  name: string;
  unitPrice: number;
  quantity: number;
  options: string[];
  note: string | null;
  status: string;
};

export type ReceiptLine = {
  name: string;
  options: string[];
  note: string | null;
  unitPrice: number;
  quantity: number;
  amount: number;
};

export function groupReceiptLines(items: ReceiptSourceItem[]): ReceiptLine[] {
  const lines = new Map<string, ReceiptLine>();
  for (const it of items) {
    if (it.status === "CANCELLED") continue;
    const key = JSON.stringify([it.name, it.options, it.unitPrice, it.note ?? ""]);
    const line = lines.get(key);
    if (line) {
      line.quantity += it.quantity;
      line.amount += it.unitPrice * it.quantity;
    } else {
      lines.set(key, {
        name: it.name,
        options: it.options,
        note: it.note,
        unitPrice: it.unitPrice,
        quantity: it.quantity,
        amount: it.unitPrice * it.quantity,
      });
    }
  }
  return [...lines.values()];
}

export const RECEIPT_WIDTHS = [80, 58] as const;
export type ReceiptWidth = (typeof RECEIPT_WIDTHS)[number];

export function parseReceiptWidth(v: unknown): ReceiptWidth {
  return v === "58" || v === 58 ? 58 : 80;
}
