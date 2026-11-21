import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** Khối giữ chỗ khi đang tải — cùng hình khối với giao diện thật để không bị "giật" khi dữ liệu về. */
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden style={style} className={cn("animate-pulse rounded-2xl bg-ink/10", className)} />;
}

export function SkeletonCard({ className, children }: { className?: string; children?: React.ReactNode }) {
  return <div className={cn("rounded-3xl border border-ink/15 bg-paper p-3", className)}>{children}</div>;
}

export function LoadingLabel({ text = "Đang tải…" }: { text?: string }) {
  return (
    <p role="status" className="sr-only">
      {text}
    </p>
  );
}
