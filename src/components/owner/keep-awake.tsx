"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Sun, SunDim } from "lucide-react";
import { cn } from "@/lib/utils";

const KEY = "owner:keep-awake";

/**
 * "Giữ màn hình sáng" cho máy đặt ở quầy/bếp (Screen Wake Lock API):
 * màn hình không tự tắt → trang vẫn chạy, chuông báo đơn vẫn kêu.
 * Trình duyệt tự nhả khóa khi chuyển tab → xin lại khi quay về.
 */
export function KeepAwakeButton({ className }: { className?: string }) {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const lock = useRef<WakeLockSentinel | null>(null);

  const acquire = useCallback(async () => {
    try {
      lock.current = await navigator.wakeLock.request("screen");
      lock.current.addEventListener("release", () => (lock.current = null));
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    const ok = typeof navigator !== "undefined" && "wakeLock" in navigator;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tính năng trình duyệt chỉ biết ở client
    setSupported(ok);
    if (ok && localStorage.getItem(KEY) === "1") void acquire().then(setOn);
  }, [acquire]);

  useEffect(() => {
    if (!on) return;
    const again = () => {
      if (document.visibilityState === "visible" && !lock.current) void acquire();
    };
    document.addEventListener("visibilitychange", again);
    return () => document.removeEventListener("visibilitychange", again);
  }, [on, acquire]);

  if (!supported) return null;

  const toggle = async () => {
    if (on) {
      await lock.current?.release();
      lock.current = null;
      localStorage.setItem(KEY, "0");
      setOn(false);
    } else {
      const ok = await acquire();
      localStorage.setItem(KEY, ok ? "1" : "0");
      setOn(ok);
    }
  };

  return (
    <button
      onClick={toggle}
      aria-pressed={on}
      title="Giữ màn hình luôn sáng để không bỏ lỡ đơn (dùng cho máy ở quầy/bếp)"
      className={cn(
        "press inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-ink/5 transition-colors",
        on ? "bg-[#fac775] text-[#633806]" : "bg-paper text-ink-soft",
        className,
      )}
    >
      {on ? <Sun className="size-4" /> : <SunDim className="size-4" />}
      {on ? "Màn hình luôn sáng" : "Giữ màn hình sáng"}
    </button>
  );
}
