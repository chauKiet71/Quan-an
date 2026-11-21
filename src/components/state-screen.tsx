import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Màn hình trạng thái (lỗi / trống / đóng cửa) với biểu tượng lớn. */
export function StateScreen({
  sticker,
  title,
  description,
  action,
  tone = "sun",
}: {
  sticker: React.ReactNode;
  title: string;
  description?: string;
  action?: { href: string; label: string };
  tone?: "sun" | "lime" | "grape" | "bubble";
}) {
  const bg = { sun: "bg-sun/50", lime: "bg-lime/60", grape: "bg-grape/60", bubble: "bg-bubble/60" }[tone];
  return (
    <main className="bg-dots flex min-h-dvh flex-col items-center justify-center bg-canvas px-6 text-center">
      <div className={cn("animate-pop-in grid size-28 place-items-center rounded-[2rem] ring-8 ring-paper/70", bg)}>{sticker}</div>
      <h1 className="mt-7 text-3xl font-extrabold tracking-[-0.025em]">{title}</h1>
      {description && <p className="mt-2 max-w-sm text-ink-soft">{description}</p>}
      {action && (
        <Link href={action.href} className={buttonClass("primary", "lg", "mt-6")}>
          {action.label}
        </Link>
      )}
    </main>
  );
}
