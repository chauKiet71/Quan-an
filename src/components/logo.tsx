import Link from "next/link";
import { QrCode } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-2.5 font-display text-xl font-extrabold", className)}>
      <span className="grid size-9 place-items-center rounded-[11px] bg-linear-135 from-tomato to-[#ff9a5c] text-white">
        <QrCode className="size-[18px]" strokeWidth={2.4} />
      </span>
      <span>
        Quét<span className="text-tomato">Là</span>Order
      </span>
    </Link>
  );
}
