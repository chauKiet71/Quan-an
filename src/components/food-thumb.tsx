import { Coffee, CupSoda, Pizza, Soup, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

/** Màu nền pastel cho ảnh món mặc định. */
const SOFT_COLORS = ["bg-sun/30", "bg-grape/25", "bg-lime/40", "bg-sky/30", "bg-bubble/30", "bg-mint/30"];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export type Kind = "coffee" | "drink" | "soup" | "snack" | "other";

export function iconKind(text: string): Kind {
  const t = text.toLowerCase();
  if (/(cà phê|cafe|coffee|bạc xỉu|americano|latte)/.test(t)) return "coffee";
  if (/(trà|sữa|nước|soda|sinh tố|matcha)/.test(t)) return "drink";
  if (/(phở|bún|mì|lẩu|cháo|canh)/.test(t)) return "soup";
  if (/(pizza|gà|khoai|bánh|ăn vặt)/.test(t)) return "snack";
  return "other";
}

function KindIcon({ kind, rotate, plain }: { kind: Kind; rotate: number; plain?: boolean }) {
  const props = { className: cn("relative size-1/2", plain ? "size-2/5" : "text-ink"), strokeWidth: 1.75, style: { rotate: `${rotate}deg` } };
  switch (kind) {
    case "coffee":
      return <Coffee {...props} />;
    case "drink":
      return <CupSoda {...props} />;
    case "soup":
      return <Soup {...props} />;
    case "snack":
      return <Pizza {...props} />;
    default:
      return <UtensilsCrossed {...props} />;
  }
}

const KIND_ICONS = { coffee: Coffee, drink: CupSoda, soup: Soup, snack: Pizza, other: UtensilsCrossed } as const;

/** Icon theo loại món/danh mục (đoán từ tên), dùng cho tab danh mục. */
export function FoodKindIcon({ text, className }: { text: string; className?: string }) {
  const Icon = KIND_ICONS[iconKind(text)];
  return <Icon className={className} strokeWidth={1.75} aria-hidden />;
}

/** Ảnh món; nếu chưa có ảnh thì hiện ô màu kẹo + icon theo loại món. */
export function FoodThumb({
  name,
  hint,
  imageUrl,
  className,
  plain,
}: {
  name: string;
  hint?: string;
  imageUrl?: string | null;
  className?: string;
  /** Giao diện tối giản: không viền đậm, ô xám nhạt thay cho màu kẹo. */
  plain?: boolean;
}) {
  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt={name}
        loading="lazy"
        className={cn("aspect-square object-cover", plain ? "rounded-xl" : "rounded-2xl", className)}
      />
    );
  }
  const kind = iconKind(`${hint ?? ""} ${name}`);
  const h = hash(name);
  return (
    <div
      aria-hidden
      className={cn(
        "relative grid aspect-square place-items-center overflow-hidden",
        plain ? "rounded-xl" : "rounded-2xl",
        "text-ink/60",
        SOFT_COLORS[h % SOFT_COLORS.length],
        className,
      )}
    >
      <KindIcon kind={kind} rotate={0} plain />
    </div>
  );
}
