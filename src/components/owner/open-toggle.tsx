"use client";

import { useOptimistic, useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { toggleOpenAction } from "@/server/actions/owner";
import { cn } from "@/lib/utils";

/**
 * Công tắc "Đang mở / Tạm nghỉ" — tạm nghỉ thì khách xem được menu nhưng không gọi món được.
 * variant "card": thẻ to ở cuối menu bên trái; "pill": nút gọn trên thanh trên cùng (điện thoại).
 */
export function OpenToggle({ isOpen, variant = "pill" }: { isOpen: boolean; variant?: "pill" | "card" }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [open, setOpen] = useOptimistic(isOpen);

  const toggle = () =>
    start(async () => {
      setOpen(!open);
      const res = await toggleOpenAction();
      if (!res.ok) toast("error", res.error);
    });

  const knob = (
    <span className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", open ? "bg-forest-3" : "bg-ink/20")}>
      <span className={cn("absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-all", open ? "left-[18px]" : "left-0.5")} />
    </span>
  );

  if (variant === "card") {
    return (
      <button
        role="switch"
        aria-checked={open}
        disabled={pending}
        onClick={toggle}
        className={cn(
          "press flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors",
          open ? "bg-forest-soft text-forest-2" : "bg-canvas text-ink-soft",
        )}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold">{open ? "Đang mở cửa" : "Tạm nghỉ"}</span>
          <span className="block text-xs opacity-80">{open ? "Khách gọi món được" : "Khách chỉ xem menu"}</span>
        </span>
        {knob}
      </button>
    );
  }

  return (
    <button
      role="switch"
      aria-checked={open}
      disabled={pending}
      onClick={toggle}
      className={cn(
        "press flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors",
        open ? "bg-forest-soft text-forest-2" : "bg-paper text-ink-soft ring-1 ring-ink/5",
      )}
    >
      {knob}
      {open ? "Đang mở" : "Tạm nghỉ"}
    </button>
  );
}
