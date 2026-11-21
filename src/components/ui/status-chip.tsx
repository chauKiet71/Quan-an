import { Check, ChefHat, Clock3, X } from "lucide-react";
import type { ItemStatus } from "@/generated/prisma/enums";
import { ITEM_STATUS_LABEL } from "@/lib/item-status";
import { cn } from "@/lib/utils";

const ICON: Record<ItemStatus, typeof Check> = { PENDING: Clock3, PREPARING: ChefHat, DONE: Check, CANCELLED: X };

/** Màu pastel theo trạng thái. */
const SOFT: Record<ItemStatus, string> = {
  PENDING: "bg-sun/35 text-[#8a6500]",
  PREPARING: "bg-grape/30 text-[#534ab7]",
  DONE: "bg-lime/45 text-[#3b6d11]",
  CANCELLED: "bg-ink/5 text-ink/50",
};

/** Nhãn trạng thái món — có icon + chữ, không chỉ dựa vào màu. */
export function StatusChip({ status, className }: { status: ItemStatus; className?: string; /** @deprecated giao diện chung đã là bản pastel */ plain?: boolean }) {
  const Icon = ICON[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs whitespace-nowrap",
        "font-semibold",
        SOFT[status],
        className,
      )}
    >
      <Icon className={cn("size-3.5", status === "PREPARING" && "animate-wiggle")} aria-hidden strokeWidth={2.5} />
      {ITEM_STATUS_LABEL[status]}
    </span>
  );
}

export function Pill({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-semibold",
        className,
      )}
    >
      {children}
    </span>
  );
}
