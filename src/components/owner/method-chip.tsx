import { cn } from "@/lib/utils";

/** Nhãn phương thức thanh toán khách đã chọn: tiền mặt (xanh lá) / chuyển khoản (xanh dương). */
export function MethodChip({ method, className }: { method: "CASH" | "VIETQR" | null; className?: string }) {
  if (!method) return null;
  return (
    <span
      className={cn(
        "ml-1 inline-flex rounded-full px-2 py-0.5 align-middle text-xs font-semibold",
        method === "CASH" ? "bg-[#eaf3de] text-[#27500a]" : "bg-[#e6f1fb] text-[#0c447c]",
        className,
      )}
    >
      {method === "CASH" ? "Tiền mặt" : "Chuyển khoản"}
    </span>
  );
}
