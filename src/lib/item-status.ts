import type { ItemStatus } from "@/generated/prisma/enums";

export type Actor = "CUSTOMER" | "OWNER";

/**
 * Trạng thái món chỉ đi tiến:
 *   PENDING (Chờ xác nhận) → PREPARING (Đang làm) → DONE (Đã xong)
 *   PENDING/PREPARING → CANCELLED
 * Khách chỉ được hủy (xóa) món khi còn PENDING.
 */
const OWNER_TRANSITIONS: Record<ItemStatus, ItemStatus[]> = {
  PENDING: ["PREPARING", "CANCELLED"],
  PREPARING: ["DONE", "CANCELLED"],
  DONE: [],
  CANCELLED: [],
};

const CUSTOMER_TRANSITIONS: Record<ItemStatus, ItemStatus[]> = {
  PENDING: ["CANCELLED"],
  PREPARING: [],
  DONE: [],
  CANCELLED: [],
};

export function canTransition(from: ItemStatus, to: ItemStatus, actor: Actor) {
  const table = actor === "OWNER" ? OWNER_TRANSITIONS : CUSTOMER_TRANSITIONS;
  return table[from].includes(to);
}

/** Các trạng thái hiện tại mà từ đó có thể chuyển sang `to`. */
export function sourcesFor(to: ItemStatus, actor: Actor): ItemStatus[] {
  const table = actor === "OWNER" ? OWNER_TRANSITIONS : CUSTOMER_TRANSITIONS;
  return (Object.keys(table) as ItemStatus[]).filter((from) => table[from].includes(to));
}

export const ITEM_STATUS_LABEL: Record<ItemStatus, string> = {
  PENDING: "Chờ xác nhận",
  PREPARING: "Đang làm",
  DONE: "Đã xong",
  CANCELLED: "Đã hủy",
};
