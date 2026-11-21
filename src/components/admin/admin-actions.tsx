"use client";

import { useTransition } from "react";
import { Check, Lock, LockOpen, Pause, Play } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { setRestaurantStatusAction, toggleUserLockAction } from "@/server/actions/admin";
import { cn } from "@/lib/utils";

const btn = "press inline-flex h-9 items-center gap-1 rounded-xl border border-ink/10 px-3 text-sm font-bold disabled:opacity-50";

export function RestaurantStatusButtons({ id, status }: { id: string; status: "PENDING" | "ACTIVE" | "SUSPENDED" }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const set = (s: "ACTIVE" | "SUSPENDED", msg: string) =>
    start(async () => {
      const res = await setRestaurantStatusAction(id, s);
      toast(res.ok ? "success" : "error", res.ok ? msg : res.error);
    });

  if (status === "PENDING")
    return (
      <button disabled={pending} onClick={() => set("ACTIVE", "Đã duyệt quán")} className={cn(btn, "bg-lime shadow-pop-sm")}>
        <Check className="size-4" /> Duyệt
      </button>
    );
  if (status === "ACTIVE")
    return (
      <button disabled={pending} onClick={() => confirm("Tạm khóa quán này?") && set("SUSPENDED", "Đã khóa quán")} className={cn(btn, "bg-paper")}>
        <Pause className="size-4" /> Khóa
      </button>
    );
  return (
    <button disabled={pending} onClick={() => set("ACTIVE", "Đã mở lại quán")} className={cn(btn, "bg-sun")}>
      <Play className="size-4" /> Mở lại
    </button>
  );
}

export function UserLockButton({ id, locked, self }: { id: string; locked: boolean; self: boolean }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  if (self) return <span className="text-sm font-semibold text-ink-soft">Bạn</span>;
  return (
    <button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await toggleUserLockAction(id);
          toast(res.ok ? "success" : "error", res.ok ? (locked ? "Đã mở khóa" : "Đã khóa tài khoản") : res.error);
        })
      }
      className={cn(btn, locked ? "bg-sun" : "bg-paper")}
    >
      {locked ? <LockOpen className="size-4" /> : <Lock className="size-4" />}
      {locked ? "Mở khóa" : "Khóa"}
    </button>
  );
}
