"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export type LiveEvent = { type: string; tableName?: string; roundId?: string };

/**
 * Nghe SSE; mỗi khi có sự kiện thì router.refresh() để server component tải lại dữ liệu.
 * Mất kết nối → EventSource tự nối lại; trong lúc đó polling 10s dự phòng.
 */
export function useLive(url: string, onEvent?: (e: LiveEvent) => void) {
  const router = useRouter();
  const [connected, setConnected] = useState(false);
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  });

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 150);
    };

    let live = false;
    let helloCount = 0;
    const es = new EventSource(url);
    es.onerror = () => {
      live = false;
      setConnected(false);
    };
    es.onmessage = (msg) => {
      try {
        const e = JSON.parse(msg.data) as LiveEvent;
        if (e.type === "hello") {
          // Server chỉ gửi hello sau khi LISTEN xong → lúc này mới thật sự "Live".
          live = true;
          setConnected(true);
          // Nối lại sau khi rớt mạng: tải lại 1 lần để bắt kịp sự kiện đã lỡ.
          if (helloCount++ > 0) refresh();
          return;
        }
        handler.current?.(e);
        refresh();
      } catch {
        /* bỏ qua */
      }
    };

    // Mất realtime → polling 10s. Có realtime vẫn làm mới nhẹ mỗi 60s để chắc chắn không lệch.
    let ticks = 0;
    const poll = setInterval(() => {
      ticks++;
      if (document.visibilityState !== "visible") return;
      if (!live || ticks % 6 === 0) router.refresh();
    }, 10_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      es.close();
      clearInterval(poll);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url, router]);

  return connected;
}

export function LiveRefresh({ url }: { url: string }) {
  useLive(url);
  return null;
}

export function LiveDot({ connected }: { connected: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-bold"
      title={connected ? "Đang cập nhật trực tiếp" : "Đang kết nối lại…"}
    >
      <span className={`size-2.5 rounded-full border border-ink/10 ${connected ? "bg-lime" : "animate-pulse bg-sun"}`} />
      {connected ? "Live" : "Đang nối lại"}
    </span>
  );
}
