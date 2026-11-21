"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Bottom sheet trên mobile, hộp giữa màn hình trên desktop.
 * Đóng bằng Esc, bấm nền mờ, hoặc nút X.
 */
export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  className,
  plain,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  /** Giao diện tối giản: nền trắng, không viền đậm/bóng đổ. */
  plain?: boolean;
}) {
  const reduce = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <SheetLayer key="sheet">
          <motion.div
            className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={cn(
              "relative z-10 flex max-h-[92dvh] w-full flex-col bg-cream outline-none",
              plain
                ? "rounded-t-3xl bg-paper sm:max-w-lg sm:rounded-3xl"
                : "rounded-t-[2rem] bg-paper sm:max-w-lg sm:rounded-[2rem] sm:shadow-pop-lg",
              className,
            )}
            initial={reduce ? { opacity: 0 } : { y: "100%" }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 340 }}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-12 rounded-full bg-ink/20 sm:hidden" aria-hidden />
            <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-2">
              <h2 className={plain ? "text-lg font-semibold" : "text-xl font-bold"}>{title}</h2>
              <button
                onClick={onClose}
                aria-label="Đóng"
                className="press grid size-10 place-items-center rounded-full bg-canvas text-ink-soft hover:bg-line"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className={cn("flex-1 overflow-y-auto px-5 pb-4", plain && "no-scrollbar")}>{children}</div>
            {footer && (
              <div
                className={cn(
                  "bg-paper px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]",
                  plain ? "border-t border-ink/10 sm:rounded-b-3xl" : "border-t border-ink/10 sm:rounded-b-[2rem]",
                )}
              >
                {footer}
              </div>
            )}
          </motion.div>
        </SheetLayer>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * Lớp phủ của sheet. Khi đang chạy hiệu ứng đóng, lớp này bỏ qua mọi cú chạm —
 * nếu không, khách bấm "+" ở món khác ngay sau khi đóng sẽ chạm vào nền mờ đang biến mất.
 */
function SheetLayer({ children }: { children: React.ReactNode }) {
  const isPresent = useIsPresent();
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      style={isPresent ? undefined : { pointerEvents: "none" }}
    >
      {children}
    </div>
  );
}
