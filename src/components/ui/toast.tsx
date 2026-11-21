"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";

export type ToastAction = { label: string; onClick: () => void };
type Toast = { id: number; kind: "success" | "error"; text: string; action?: ToastAction };
type Push = (kind: Toast["kind"], text: string, action?: ToastAction) => void;

const Ctx = createContext<Push>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback<Push>(
    (kind, text, action) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-2), { id, kind, text, action }]);
      setTimeout(() => dismiss(id), action ? 3200 : 3500);
    },
    [dismiss],
  );

  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-4">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ y: -20, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className={cn(
                "pop pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl bg-paper py-2 pr-2 pl-4 text-sm font-semibold",
                !t.action && "py-3 pr-4",
                t.kind === "success" ? "text-forest-2 [&>svg]:text-forest-3" : "text-[#9a3412] [&>svg]:text-[#c2410c]",
              )}
              role={t.kind === "error" ? "alert" : "status"}
            >
              {t.kind === "success" ? <CircleCheck className="size-5 shrink-0" /> : <CircleAlert className="size-5 shrink-0" />}
              <span className="flex-1">{t.text}</span>
              {t.action && (
                <button
                  onClick={() => {
                    t.action!.onClick();
                    dismiss(t.id);
                  }}
                  className="press shrink-0 rounded-full bg-forest px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  {t.action.label}
                </button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  return useContext(Ctx);
}
