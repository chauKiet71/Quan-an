/**
 * Tính giá phía server. Không bao giờ tin giá gửi lên từ client:
 * client chỉ gửi menuItemId + optionIds + quantity.
 */

export type PricingOption = { id: string; name: string; priceDelta: number };
export type PricingGroup = {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  options: PricingOption[];
};
export type PricingMenuItem = {
  id: string;
  name: string;
  price: number;
  available: boolean;
  optionGroups: PricingGroup[];
};

export type CartLineInput = {
  menuItemId: string;
  quantity: number;
  optionIds: string[];
  note?: string;
};

export type SelectedOption = { group: string; option: string; priceDelta: number };

export type PricedLine = {
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  note: string | null;
  selectedOptions: SelectedOption[];
};

export const MAX_QTY_PER_LINE = 50;
export const MAX_LINES_PER_ROUND = 40;

export class PricingError extends Error {}

export function priceLine(item: PricingMenuItem | undefined, line: CartLineInput): PricedLine {
  if (!item) throw new PricingError("Món này không còn trong menu");
  if (!item.available) throw new PricingError(`"${item.name}" đã hết`);
  if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_QTY_PER_LINE) {
    throw new PricingError(`Số lượng "${item.name}" không hợp lệ`);
  }

  const chosen = new Set(line.optionIds);
  const known = new Set(item.optionGroups.flatMap((g) => g.options.map((o) => o.id)));
  for (const id of chosen) {
    if (!known.has(id)) throw new PricingError(`Tùy chọn của "${item.name}" không hợp lệ`);
  }

  const selectedOptions: SelectedOption[] = [];
  let unitPrice = item.price;
  for (const group of item.optionGroups) {
    const picked = group.options.filter((o) => chosen.has(o.id));
    if (picked.length < group.minSelect) {
      throw new PricingError(`Vui lòng chọn ${group.name} cho "${item.name}"`);
    }
    if (picked.length > group.maxSelect) {
      throw new PricingError(`${group.name}: chọn tối đa ${group.maxSelect}`);
    }
    for (const o of picked) {
      unitPrice += o.priceDelta;
      selectedOptions.push({ group: group.name, option: o.name, priceDelta: o.priceDelta });
    }
  }

  const note = line.note?.trim().slice(0, 200) || null;
  return {
    menuItemId: item.id,
    name: item.name,
    unitPrice: Math.max(0, unitPrice),
    quantity: line.quantity,
    note,
    selectedOptions,
  };
}

export function priceCart(items: PricingMenuItem[], lines: CartLineInput[]): PricedLine[] {
  if (lines.length === 0) throw new PricingError("Giỏ món đang trống");
  if (lines.length > MAX_LINES_PER_ROUND) throw new PricingError("Giỏ món quá nhiều dòng");
  const byId = new Map(items.map((i) => [i.id, i]));
  return lines.map((l) => priceLine(byId.get(l.menuItemId), l));
}

/** Tổng tiền hóa đơn: món đã hủy không tính. */
export function billTotal(items: { unitPrice: number; quantity: number; status: string }[]) {
  return items
    .filter((i) => i.status !== "CANCELLED")
    .reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
}
