export type OptionView = { id: string; name: string; priceDelta: number };
export type OptionGroupView = { id: string; name: string; minSelect: number; maxSelect: number; options: OptionView[] };
export type MenuItemView = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  available: boolean;
  categoryName: string;
  optionGroups: OptionGroupView[];
};
export type CategoryView = { id: string; name: string; items: MenuItemView[] };

export type BillSummary = {
  status: "OPEN" | "CHECKOUT_REQUESTED" | "PAID" | "CANCELLED";
  total: number;
  activeCount: number;
} | null;

export type CartLine = {
  key: string;
  menuItemId: string;
  name: string;
  quantity: number;
  optionIds: string[];
  optionLabels: string[];
  /** Giá hiển thị tạm ở client — server luôn tính lại khi gửi. */
  unitPrice: number;
  note?: string;
};
