"use client";

import { useState } from "react";
import Link from "next/link";
import { Printer, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { RECEIPT_WIDTHS } from "@/lib/receipt";
import { CONNECTORS, usePrinterConfig } from "@/lib/printer/config";
import { printErrorMessage, printTarget } from "@/lib/printer/client";
import { cn } from "@/lib/utils";

/**
 * Nút "In hóa đơn": in theo kết nối máy in đã chọn trong Cài đặt (mặc định: hộp thoại in của
 * trình duyệt). Khổ giấy (80/58mm) nhớ theo từng máy, vì mỗi quầy có thể dùng máy in khác nhau.
 */
export function PrintReceiptButton({ billId, className }: { billId: string; className?: string }) {
  const toast = useToast();
  const [config, update] = usePrinterConfig();
  const [printing, setPrinting] = useState(false);

  const print = async () => {
    setPrinting(true);
    try {
      await printTarget({ kind: "bill", billId }, config);
      if (config.connector !== "browser") toast("success", "Đã gửi hóa đơn tới máy in");
    } catch (e) {
      toast("error", printErrorMessage(e));
    } finally {
      setPrinting(false);
    }
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex rounded-xl border border-ink/10 bg-paper p-0.5" role="radiogroup" aria-label="Khổ giấy in">
        {RECEIPT_WIDTHS.map((w) => (
          <button
            key={w}
            role="radio"
            aria-checked={config.width === w}
            onClick={() => update({ width: w })}
            className={cn("h-8 rounded-lg px-2.5 text-xs font-extrabold", config.width === w ? "bg-forest text-white" : "text-ink-soft")}
          >
            {w}mm
          </button>
        ))}
      </div>
      <Button variant="white" onClick={print} loading={printing} title={`Kết nối: ${CONNECTORS[config.connector].label}`}>
        <Printer className="size-5" /> In hóa đơn
      </Button>
      <Link
        href="/owner/settings#may-in"
        aria-label="Cài đặt máy in"
        title="Cài đặt máy in"
        className="grid size-10 place-items-center rounded-xl text-ink-soft hover:bg-paper hover:text-ink"
      >
        <Settings2 className="size-5" />
      </Link>
    </div>
  );
}
