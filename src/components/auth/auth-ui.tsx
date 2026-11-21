import type { InputHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { CircleAlert, Eye, EyeOff, QrCode, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/* Thành phần dùng chung cho các trang đăng nhập / mở quán (giao diện hiện đại) */

export function AuthLogo({ dark }: { dark?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5 font-display text-xl font-extrabold">
      <span className="grid size-9 place-items-center rounded-[11px] bg-linear-135 from-tomato to-[#ff9a5c] text-white">
        <QrCode className="size-[18px]" strokeWidth={2.4} />
      </span>
      <span>
        Quét<span className={dark ? "text-[#ff9a7a]" : "text-tomato"}>Là</span>Order
      </span>
    </Link>
  );
}

export function AuthField({
  name,
  label,
  icon: Icon,
  error,
  trailing,
  children,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  name: string;
  label: string;
  icon: LucideIcon;
  error?: string;
  trailing?: ReactNode;
  children?: ReactNode;
}) {
  const errId = `${name}-error`;
  return (
    <div className="flex flex-col gap-[7px]">
      <label htmlFor={name} className="text-sm font-semibold">
        {label}
      </label>
      <div className="group relative">
        <Icon
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 transition-colors group-focus-within:text-forest-3",
            error ? "text-[#c2410c]" : "text-[#9aa19d]",
          )}
        />
        <input
          id={name}
          name={name}
          aria-invalid={!!error}
          aria-describedby={error ? errId : undefined}
          className={cn(
            "h-[50px] w-full rounded-[14px] border pl-[42px] text-[15px] text-ink outline-none transition placeholder:text-[#a3a9a5]",
            "hover:border-[#d3d7d1] focus:border-forest-3 focus:bg-paper focus:shadow-[0_0_0_4px_rgb(15_110_86/0.12)]",
            trailing ? "pr-[50px]" : "pr-3.5",
            error ? "border-[#c2410c] bg-[#fff7f3]" : "border-line bg-canvas",
          )}
          {...props}
        />
        {trailing}
      </div>
      {error && (
        <p id={errId} className="flex items-center gap-1.5 text-[13px] font-medium text-[#c2410c]">
          <CircleAlert className="size-3.5" aria-hidden /> {error}
        </p>
      )}
      {children}
    </div>
  );
}

export function FloatBadge({ className, tone, icon: Icon, title, sub }: { className: string; tone: string; icon: LucideIcon; title: string; sub: string }) {
  return (
    <div className={cn("absolute flex animate-bob items-center gap-[9px] rounded-2xl bg-paper px-3 py-2.5 text-left text-xs shadow-[0_18px_40px_-16px_rgb(0_0_0/0.45)]", className)}>
      <span className={cn("grid size-8 place-items-center rounded-[10px]", tone)}>
        <Icon className="size-4" />
      </span>
      <div>
        <b className="block text-[13px]">{title}</b>
        {sub}
      </div>
    </div>
  );
}

export function PasswordToggle({ shown, onToggle }: { shown: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={shown ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
      aria-pressed={shown}
      className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-[10px] text-ink-soft hover:bg-line"
    >
      {shown ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
    </button>
  );
}

export function FormAlert({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-4 flex items-start gap-3 rounded-2xl border border-[#fbd5c5] bg-[#fff7f3] px-4 py-3.5 text-sm text-[#9a3412]">
      <CircleAlert className="mt-px size-[18px] flex-none" aria-hidden /> {message}
    </p>
  );
}
