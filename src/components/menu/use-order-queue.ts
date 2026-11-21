"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addRoundAction } from "@/server/actions/bill";

/**
 * Hàng chờ gọi món (optimistic UI):
 *  - Bấm "Thêm món" → giao diện báo thành công NGAY, món vào hàng chờ.
 *  - Sau DELAY_MS (3 giây) không thêm gì nữa → gửi cả hàng chờ xuống DB trong 1 đợt
 *    (bếp nhận 1 thẻ thay vì nhiều thẻ lẻ). Thêm liên tục thì gửi chậm nhất sau MAX_WAIT_MS.
 *  - Trong lúc chờ có thể Hoàn tác (món chưa hề được gửi).
 *  - Không để mất món: lưu hàng chờ vào localStorage; trang bị ẩn/đóng → gửi ngay;
 *    mở lại trang mà còn món chưa gửi → gửi tiếp; rớt mạng → thử lại sau 5 giây.
 */

export const DELAY_MS = 3000;
const MAX_WAIT_MS = 8000;
const RETRY_MS = 5000;

/** Sự kiện phát ra mỗi khi hàng chờ đổi — trang hóa đơn nghe để hiện món "Đang gửi". */
export const PENDING_ORDER_EVENT = "pending-order-change";
const storageKeyOf = (qrToken: string) => `pending-order:${qrToken}`;

/** Đọc các món còn trong hàng chờ (chưa gửi xong) của bàn này. */
export function readPendingOrder(qrToken: string): QueuedLine[] {
  try {
    const raw = localStorage.getItem(storageKeyOf(qrToken));
    return raw ? (JSON.parse(raw) as QueuedLine[]) : [];
  } catch {
    return [];
  }
}

export type QueuedLine = {
  key: string;
  menuItemId: string;
  name: string;
  quantity: number;
  optionIds: string[];
  note?: string;
  unitPrice: number;
};

export type FlushResult = { ok: true; lines: QueuedLine[] } | { ok: false; error: string; lines: QueuedLine[] };

export function useOrderQueue(qrToken: string, onResult: (r: FlushResult) => void) {
  const storageKey = storageKeyOf(qrToken);
  const [pending, setPending] = useState<QueuedLine[]>([]);
  const pendingRef = useRef<QueuedLine[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const firstAddedAt = useRef<number | null>(null);
  const inFlight = useRef<Promise<void> | null>(null);
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  });

  const save = useCallback(
    (lines: QueuedLine[]) => {
      pendingRef.current = lines;
      setPending(lines);
      try {
        if (lines.length) localStorage.setItem(storageKey, JSON.stringify(lines));
        else localStorage.removeItem(storageKey);
      } catch {
        /* localStorage có thể bị chặn (chế độ ẩn danh) — vẫn chạy được, chỉ mất khả năng khôi phục */
      }
      window.dispatchEvent(new CustomEvent(PENDING_ORDER_EVENT, { detail: { qrToken } }));
    },
    [storageKey, qrToken],
  );

  const flushRef = useRef<() => Promise<void>>(async () => {});

  const schedule = useCallback((ms: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flushRef.current(), ms);
  }, []);

  /** Gửi ngay mọi món đang chờ. Gọi nhiều lần cùng lúc vẫn an toàn (chạy tuần tự). */
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = undefined;
    firstAddedAt.current = null;
    while (inFlight.current) await inFlight.current;
    const batch = pendingRef.current;
    if (batch.length === 0) return;

    const run = (async () => {
      let res: Awaited<ReturnType<typeof addRoundAction>>;
      try {
        res = await addRoundAction(
          qrToken,
          batch.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity, optionIds: l.optionIds, note: l.note })),
        );
      } catch {
        // Lỗi mạng: giữ nguyên hàng chờ, thử lại sau.
        schedule(RETRY_MS);
        return;
      }
      const sent = new Set(batch.map((l) => l.key));
      save(pendingRef.current.filter((l) => !sent.has(l.key)));
      onResultRef.current(res.ok ? { ok: true, lines: batch } : { ok: false, error: res.error, lines: batch });
    })();
    inFlight.current = run;
    try {
      await run;
    } finally {
      inFlight.current = null;
    }
    // Có món mới được thêm trong lúc đang gửi → hẹn gửi tiếp.
    if (pendingRef.current.length > 0 && !timer.current) schedule(DELAY_MS);
  }, [qrToken, save, schedule]);

  useEffect(() => {
    flushRef.current = flush;
  }, [flush]);

  /** Thêm món vào hàng chờ — trả về key để Hoàn tác. */
  const add = useCallback(
    (line: Omit<QueuedLine, "key">) => {
      const key = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      save([...pendingRef.current, { ...line, key }]);
      const now = Date.now();
      firstAddedAt.current ??= now;
      const waitedSoFar = now - firstAddedAt.current;
      schedule(Math.max(0, Math.min(DELAY_MS, MAX_WAIT_MS - waitedSoFar)));
      return key;
    },
    [save, schedule],
  );

  /** Hoàn tác — chỉ được khi món chưa gửi. Trả về false nếu đã gửi rồi. */
  const undo = useCallback(
    (key: string) => {
      if (!pendingRef.current.some((l) => l.key === key)) return false;
      const rest = pendingRef.current.filter((l) => l.key !== key);
      save(rest);
      if (rest.length === 0) {
        clearTimeout(timer.current);
        timer.current = undefined;
        firstAddedAt.current = null;
      }
      return true;
    },
    [save],
  );

  useEffect(() => {
    // Mở lại trang mà còn món chưa kịp gửi (lần trước tắt trình duyệt giữa chừng) → gửi tiếp.
    try {
      const raw = localStorage.getItem(storageKey);
      const saved = raw ? (JSON.parse(raw) as QueuedLine[]) : [];
      if (saved.length > 0) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- khôi phục từ localStorage chỉ có ở client
        save(saved);
        void flushRef.current();
      }
    } catch {
      /* dữ liệu hỏng thì bỏ */
    }

    // Trang bị ẩn / sắp đóng → gửi ngay, không đợi hết 3 giây.
    const onHide = () => {
      if (document.visibilityState === "hidden") void flushRef.current();
    };
    const onPageHide = () => void flushRef.current();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onPageHide);
      // Rời trang menu (vd sang Danh sách đã gọi) → gửi nốt.
      void flushRef.current();
    };
  }, [storageKey, save]);

  const pendingCount = pending.reduce((s, l) => s + l.quantity, 0);
  return { add, undo, flush, pending, pendingCount };
}
