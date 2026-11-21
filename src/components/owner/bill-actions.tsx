"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Banknote, Check, ChefHat, Landmark, RotateCcw, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { confirmPaidAction, reopenBillAction, setItemStatusAction } from "@/server/actions/owner";
import { cn, formatVND } from "@/lib/utils";

/** Nút chuyển trạng thái / hủy một món trong trang chi tiết hóa đơn. */
export function ItemActions({ itemId, status: serverStatus, name }: { itemId: string; status: string; name: string }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [armed, setArmed] = useState(false);
  const [status, setStatus] = useOptimistic(serverStatus);
  if (status === "DONE" || status === "CANCELLED") return null;

  const act = (to: "PREPARING" | "DONE" | "CANCELLED") =>
    start(async () => {
      setStatus(to);
      setArmed(false);
      const res = await setItemStatusAction([itemId], to);
      if (!res.ok) toast("error", res.error);
    });

  return (
    <div className="flex shrink-0 gap-1.5">
      <button
        onClick={() => (armed ? act("CANCELLED") : (setArmed(true), setTimeout(() => setArmed(false), 3000)))}
        disabled={pending}
        aria-label={armed ? `Bấm lần nữa để hủy ${name}` : `Hủy ${name}`}
        className={cn("press flex h-9 items-center rounded-xl border border-ink/10 px-2 text-xs font-bold", armed ? "bg-tomato text-white" : "bg-paper")}
      >
        {armed ? "Hủy?" : <X className="size-4" />}
      </button>
      <button
        onClick={() => act(status === "PENDING" ? "PREPARING" : "DONE")}
        disabled={pending}
        className={cn("pop-sm press flex h-9 items-center gap-1 rounded-xl px-3 text-sm font-bold", status === "PENDING" ? "bg-grape" : "bg-lime")}
      >
        {status === "PENDING" ? <ChefHat className="size-4" /> : <Check className="size-4" />}
        {status === "PENDING" ? "Làm" : "Xong"}
      </button>
    </div>
  );
}

export function BillFooterActions({
  billId,
  status,
  total,
  unfinished,
  chosen,
  cashTendered,
}: {
  billId: string;
  status: "OPEN" | "CHECKOUT_REQUESTED";
  total: number;
  unfinished: number;
  /** Cách trả khách đã chọn khi bấm Tính tiền (null = chưa chọn). */
  chosen: "CASH" | "VIETQR" | null;
  cashTendered: number | null;
}) {
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  // null = theo lựa chọn của khách; quán chỉ chọn khi khách chưa chọn hoặc đổi ý.
  const [override, setOverride] = useState<"CASH" | "VIETQR" | null>(null);
  const [pending, start] = useTransition();
  const showPicker = !chosen;
  const method = override ?? chosen;
  const change = method === "CASH" && chosen === "CASH" && cashTendered != null ? cashTendered - total : null;

  const openSheet = () => {
    setOverride(null);
    setOpen(true);
  };

  const confirm = () =>
    start(async () => {
      if (total > 0 && !method) return toast("error", "Chọn khách trả bằng tiền mặt hay chuyển khoản");
      const res = await confirmPaidAction(billId, override);
      if (!res.ok) return toast("error", res.error);
      setOpen(false);
      toast("success", res.data.total === 0 ? "Đã đóng bàn — bàn đang trống" : `Đã thu ${formatVND(res.data.total)} — bàn đang trống`);
      router.push("/owner/tables");
    });

  const reopen = () =>
    start(async () => {
      const res = await reopenBillAction(billId);
      if (!res.ok) toast("error", res.error);
      else toast("success", "Đã mở lại hóa đơn — khách gọi thêm được");
    });

  return (
    <>
      <div className="flex flex-wrap gap-3">
        {status === "CHECKOUT_REQUESTED" && (
          <Button variant="white" size="lg" onClick={reopen} loading={pending}>
            <RotateCcw className="size-5" /> Mở lại hóa đơn
          </Button>
        )}
        <Button size="lg" variant="dark" className="flex-1" onClick={openSheet}>
          <Check className="size-5" /> {total === 0 ? "Đóng bàn" : "Xác nhận đã thu tiền"}
        </Button>
      </div>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={total === 0 ? "Đóng bàn?" : "Xác nhận thu tiền"}
        footer={
          <Button size="lg" className="w-full" onClick={confirm} loading={pending}>
            {total === 0 ? "Đóng bàn" : `Đã thu ${formatVND(total)}`}
          </Button>
        }
      >
        <div className="space-y-4 pb-2">
          <p className="text-sm text-ink-soft">
            Sau khi xác nhận, bàn tự chuyển sang <b className="text-ink">Đang trống</b> — khách tiếp theo quét QR sẽ bắt đầu hóa đơn mới.
          </p>
          {unfinished > 0 && (
            <p className="flex items-start gap-2 rounded-2xl border border-ink/10 bg-sun px-4 py-3 text-sm font-bold">
              <TriangleAlert className="mt-0.5 size-5 shrink-0" />
              Còn {unfinished} món chưa xong (Chờ xác nhận / Đang làm). Kiểm tra đã mang ra hoặc hủy trước khi thu tiền nhé.
            </p>
          )}
          {total > 0 && !showPicker && (
            <div className="space-y-2 rounded-2xl border border-ink/10 bg-cream px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-2 font-bold">
                  {chosen === "CASH" ? <Banknote className="size-5" /> : <Landmark className="size-5" />}
                  Khách chọn {chosen === "CASH" ? "tiền mặt" : "chuyển khoản"}
                </p>
              </div>
              {chosen === "CASH" && cashTendered != null && change != null && (
                <dl className="space-y-1 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-ink-soft">Khách đưa</dt>
                    <dd className="font-bold">{formatVND(cashTendered)}</dd>
                  </div>
                  <div className="flex justify-between text-base">
                    <dt className="font-bold">Thối lại khách</dt>
                    <dd className="font-extrabold">{formatVND(Math.max(0, change))}</dd>
                  </div>
                </dl>
              )}
            </div>
          )}
          {total > 0 && showPicker && (
            <>
              <p className="font-bold">Khách trả bằng</p>
              <div className="grid grid-cols-2 gap-3">
                {(["CASH", "VIETQR"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setOverride(m)}
                    aria-pressed={method === m}
                    className={cn(
                      "press flex h-20 flex-col items-center justify-center gap-1 rounded-2xl border border-ink/10 font-bold",
                      method === m ? "bg-lime shadow-pop" : "bg-paper shadow-pop-sm",
                    )}
                  >
                    {m === "CASH" ? <Banknote className="size-6" /> : <Landmark className="size-6" />}
                    {m === "CASH" ? "Tiền mặt" : "Chuyển khoản"}
                  </button>
                ))}
              </div>
              {method === "VIETQR" && (
                <p className="text-sm text-ink-soft">Kiểm tra app ngân hàng đã nhận đủ {formatVND(total)} với nội dung là mã hóa đơn trước khi xác nhận.</p>
              )}
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}
