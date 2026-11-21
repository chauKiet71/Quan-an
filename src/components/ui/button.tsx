import { forwardRef, type ButtonHTMLAttributes } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-tomato text-white shadow-[0_8px_20px_-10px_rgb(255_90_54/0.7)] hover:bg-tomato-dark",
  lime: "bg-lime text-forest hover:brightness-95",
  sun: "bg-sun text-ink hover:brightness-95",
  grape: "bg-grape text-ink hover:brightness-95",
  white: "border border-line bg-paper text-ink hover:bg-canvas",
  dark: "bg-forest text-white hover:bg-forest-2",
  danger: "border border-line bg-paper text-tomato-dark hover:border-tomato hover:bg-tomato hover:text-white",
} as const;

const sizes = {
  sm: "h-9 px-3.5 text-sm rounded-full gap-1.5",
  md: "h-11 px-5 text-[15px] rounded-full gap-2",
  lg: "h-14 px-7 text-base rounded-full gap-2.5",
  icon: "h-11 w-11 rounded-full",
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
};

export const buttonClass = (variant: ButtonVariant = "primary", size: ButtonSize = "md", extra?: string) =>
  cn(
    "press inline-flex items-center justify-center font-semibold select-none whitespace-nowrap transition",
    "disabled:opacity-50 disabled:shadow-none",
    variants[variant],
    sizes[size],
    extra,
  );

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, disabled, className, children, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
      {...props}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});
