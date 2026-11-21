"use client";

import { useId, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Circle,
  CircleCheck,
  Landmark,
  Loader2,
  Lock,
  Vault,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { reconcile } from "@/lib/reconcile";
import { cn, formatVND } from "@/lib/utils";
import { saveClosingAction } from "@/server/actions/reconcile";

type Sales = {
  cashSales: number;
  cashBills: number;
  transferSales: number;
  transferBills: number;
  billCount: number;
  transfers: { id: string; code: string; total: number; paidAt: string; table: string }[];
  ownerCancelled: { count: number; value: number };
  closedEmpty: number;
};

type Closing = {
  openingFloat: number;
  cashExpenses: number;
  countedCash: number;
  bankReceived: number;
  nextFloat: number;
  note: string | null;
  cashSales: number;
  transferSales: number;
  updatedAt: string;
};

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" });

export function ReconcileForm({
  day,
  dayLabel,
  sales,
  unclosed,
  suggestedFloat,
  closing,
}: {
  day: string;
  dayLabel: string;
  sales: Sales;
  unclosed: { count: number; total: number } | null;
  suggestedFloat: number | null;
  closing: Closing | null;
}) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [openingFloat, setOpeningFloat] = useState<number | null>(closing?.openingFloat ?? suggestedFloat);
  const [cashExpenses, setCashExpenses] = useState<number | null>(closing?.cashExpenses ?? 0);
  const [countedCash, setCountedCash] = useState<number | null>(closing?.countedCash ?? null);
  const [bankReceived, setBankReceived] = useState<number | null>(closing?.bankReceived ?? null);
  const [nextFloat, setNextFloat] = useState<number | null>(closing?.nextFloat ?? null);
  const [note, setNote] = useState(closing?.note ?? "");
  const [ticked, setTicked] = useState<Set<string>>(new Set());

  const r = reconcile({
    openingFloat: openingFloat ?? 0,
    cashSales: sales.cashSales,
    cashExpenses: cashExpenses ?? 0,
    countedCash: countedCash ?? 0,
    transferSales: sales.transferSales,
    bankReceived: bankReceived ?? 0,
    nextFloat: nextFloat ?? openingFloat ?? 0,
  });
  const ready = openingFloat !== null && countedCash !== null && bankReceived !== null;
  // Đã chốt nhưng sau đó có thêm/bớt hóa đơn → số dự kiến lúc chốt đã cũ.
  const stale = Boolean(closing && (closing.cashSales !== sales.cashSales || closing.transferSales !== sales.transferSales));
  const tickedSum = sales.transfers.filter((t) => ticked.has(t.id)).reduce((s, t) => s + t.total, 0);
  const matched = ready && r.cashDiff === 0 && r.transferDiff === 0;

  // Trạng thái theo số ĐÃ LƯU (không theo số đang sửa dở).
  const saved =
    closing &&
    reconcile({
      openingFloat: closing.openingFloat,
      cashSales: closing.cashSales,
      cashExpenses: closing.cashExpenses,
      countedCash: closing.countedCash,
      transferSales: closing.transferSales,
      bankReceived: closing.bankReceived,
      nextFloat: closing.nextFloat,
    });
  const savedOk = saved && saved.cashDiff === 0 && saved.transferDiff === 0;

  const submit = () =>
    start(async () => {
      const res = await saveClosingAction({
        day,
        openingFloat: openingFloat ?? 0,
        cashExpenses: cashExpenses ?? 0,
        countedCash: countedCash ?? 0,
        bankReceived: bankReceived ?? 0,
        nextFloat: nextFloat ?? openingFloat ?? 0,
        note: note.trim() || null,
      });
      if (!res.ok) return toast("error", res.error);
      const { cashDiff, transferDiff } = res.data;
      toast(
        cashDiff < 0 || transferDiff < 0 ? "error" : "success",
        cashDiff === 0 && transferDiff === 0 ? "Đã chốt ngày — tiền khớp" : "Đã chốt ngày — còn chênh lệch, xem lại nhé",
      );
    });

  const warnings: { text: React.ReactNode; href?: string; cta?: string }[] = [];
  if (stale) warnings.push({ text: <>Có hóa đơn thay đổi sau lần chốt trước — bấm “Chốt lại” để cập nhật số liệu.</> });
  if (unclosed && unclosed.count > 0)
    warnings.push({
      text: (
        <>
          {unclosed.count} bàn chưa thanh toán · {formatVND(unclosed.total)} — chưa tính vào doanh thu hôm nay
        </>
      ),
      href: "/owner/tables",
      cta: "Mở bàn",
    });
  if (sales.ownerCancelled.count > 0)
    warnings.push({
      text: (
        <>
          Quán tự hủy {sales.ownerCancelled.count} món · {formatVND(sales.ownerCancelled.value)} — kiểm tra lại lý do
        </>
      ),
    });
  if (sales.closedEmpty > 0) warnings.push({ text: <>{sales.closedEmpty} bàn đóng với hóa đơn 0đ (mọi món đều bị hủy)</> });

  const steps = [
    { label: "Tiền mặt", done: countedCash !== null },
    { label: "Chuyển khoản", done: bankReceived !== null },
    { label: "Chốt ngày", done: Boolean(closing) && !stale },
  ];

  const status = !closing
    ? { text: "Chưa chốt", cls: "bg-forest-3 text-sun" }
    : stale
      ? { text: "Cần chốt lại", cls: "bg-[#ef9f27] text-[#412402]" }
      : savedOk
        ? { text: "Đã chốt · khớp", cls: "bg-forest-3 text-lime" }
        : { text: "Đã chốt · có lệch", cls: "bg-[#a32d2d] text-[#fcebeb]" };

  return (
    <div className="space-y-3">
      {/* Tóm tắt ngày */}
      <section className="rounded-[22px] bg-forest p-5 text-forest-soft" aria-label="Doanh thu trong ngày">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-mint first-letter:uppercase">{dayLabel}</p>
            <p className="mt-0.5 text-3xl font-bold tracking-tight text-white">{formatVND(r.totalSales)}</p>
            <p className="text-sm text-mint">{sales.billCount} hóa đơn đã thanh toán</p>
          </div>
          <span className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-semibold", status.cls)}>{status.text}</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-2xl bg-forest-2 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-xs text-mint">
              <Banknote className="size-3.5" /> Tiền mặt · {sales.cashBills} bill
            </p>
            <p className="text-lg font-bold text-white">{formatVND(sales.cashSales)}</p>
          </div>
          <div className="rounded-2xl bg-forest-2 px-3 py-2.5">
            <p className="flex items-center gap-1.5 text-xs text-mint">
              <Landmark className="size-3.5" /> Chuyển khoản · {sales.transferBills} bill
            </p>
            <p className="text-lg font-bold text-white">{formatVND(sales.transferSales)}</p>
          </div>
        </div>
        <ol className="mt-3 grid grid-cols-3 gap-2 text-xs" aria-label="Các bước đối soát">
          {steps.map((s, i) => (
            <li
              key={s.label}
              className={cn("flex items-center gap-1.5 rounded-xl px-2.5 py-1.5", s.done ? "bg-forest-3 text-lime" : "bg-forest-2 text-[#5dcaa5]")}
            >
              {s.done ? <CircleCheck className="size-3.5 shrink-0" /> : <Circle className="size-3.5 shrink-0" />}
              <span className="truncate">
                {i + 1}. {s.label}
              </span>
            </li>
          ))}
        </ol>
      </section>

      {warnings.length > 0 && (
        <section className="rounded-[22px] bg-[#faeeda] px-5 py-4 text-[#633806]" aria-label="Cần xem lại">
          <p className="mb-1 flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4" /> Xem lại trước khi chốt
          </p>
          <ul>
            {warnings.map((w, i) => (
              <li key={i} className="flex items-center gap-3 border-t border-[#fac775] py-2 text-sm first:border-t-0">
                <span className="flex-1">{w.text}</span>
                {w.href && (
                  <Link href={w.href} className="press shrink-0 rounded-lg bg-white px-3 py-1 text-xs font-semibold">
                    {w.cta}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {/* 1. Tiền mặt */}
        <section className="rounded-[22px] bg-paper p-5 ring-1 ring-ink/5" aria-labelledby="cash-title">
          <CardHead id="cash-title" icon={<Vault className="size-4" />} iconCls="bg-[#eaf3de] text-[#3b6d11]" title="Tiền mặt tại quầy">
            {countedCash !== null && <DiffPill diff={r.cashDiff} />}
          </CardHead>
          <div className="space-y-3">
            <MoneyField
              label="Tiền lẻ đầu ngày"
              hint={suggestedFloat !== null && !closing ? "Lấy theo số tiền lẻ để lại hôm trước" : "Tiền lẻ có sẵn ở quầy lúc mở quán"}
              value={openingFloat}
              onChange={setOpeningFloat}
            />
            <MoneyField label="Tiền mặt đã chi ra" hint="Tiền lấy ở quầy để mua đá, rau, trả ship…" value={cashExpenses} onChange={setCashExpenses} />
            <Formula
              rows={[
                ["Tiền lẻ đầu ngày", formatVND(openingFloat ?? 0)],
                ["+ Khách trả tiền mặt", formatVND(sales.cashSales), "text-[#3b6d11]"],
                ["− Đã chi ra", `−${formatVND(cashExpenses ?? 0)}`],
              ]}
              total={["Quầy phải có", formatVND(r.expectedCash)]}
            />
            <MoneyField label="Tiền mặt đếm được" strong tint="bg-[#eaf3de]" value={countedCash} onChange={setCountedCash} />
          </div>
        </section>

        {/* 2. Chuyển khoản */}
        <section className="rounded-[22px] bg-paper p-5 ring-1 ring-ink/5" aria-labelledby="bank-title">
          <CardHead id="bank-title" icon={<Landmark className="size-4" />} iconCls="bg-[#e6f1fb] text-[#185fa5]" title="Chuyển khoản">
            {bankReceived !== null && <DiffPill diff={r.transferDiff} />}
          </CardHead>
          <MoneyField
            label="Ngân hàng báo nhận"
            hint="Tổng tiền vào trong ngày, xem trong app ngân hàng"
            strong
            tint="bg-[#e6f1fb]"
            value={bankReceived}
            onChange={setBankReceived}
          />
          {sales.transfers.length > 0 ? (
            <div className="mt-4">
              <div className="mb-1 flex items-center gap-2 text-sm">
                <span className="flex-1 font-semibold">Đánh dấu từng khoản đã thấy</span>
                <span className="rounded-full bg-canvas px-2 py-0.5 text-xs text-ink-soft">
                  {ticked.size}/{sales.transfers.length} · {formatVND(tickedSum)}
                </span>
              </div>
              <p className="mb-1 text-xs text-ink-soft">Nội dung chuyển khoản có mã hóa đơn — dò từng dòng để tìm khoản thiếu.</p>
              <ul>
                {sales.transfers.map((t) => {
                  const on = ticked.has(t.id);
                  return (
                    <li key={t.id}>
                      <label className="flex cursor-pointer items-center gap-2.5 border-t border-ink/5 py-2 text-sm">
                        <input
                          type="checkbox"
                          className="size-4 accent-[#1d9e75]"
                          checked={on}
                          onChange={(e) =>
                            setTicked((s) => {
                              const n = new Set(s);
                              if (e.target.checked) n.add(t.id);
                              else n.delete(t.id);
                              return n;
                            })
                          }
                        />
                        <span className={cn("min-w-0 flex-1 truncate", on && "text-ink-soft line-through")}>
                          <span className="font-mono text-xs font-semibold">{t.code}</span> · {t.table} · {fmtTime(t.paidAt)}
                        </span>
                        <span className={cn("font-semibold", on && "text-ink-soft")}>{formatVND(t.total)}</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="mt-4 rounded-xl bg-canvas px-3 py-2.5 text-sm text-ink-soft">Ngày này không có hóa đơn chuyển khoản.</p>
          )}
        </section>
      </div>

      {/* 3. Chốt ngày */}
      <section className="rounded-[22px] bg-paper p-5 ring-1 ring-ink/5" aria-labelledby="close-title">
        <CardHead id="close-title" icon={<Lock className="size-4" />} iconCls="bg-coral-soft text-coral-dark" title="Chốt ngày" />
        <div className="grid items-end gap-3 sm:grid-cols-2">
          <MoneyField
            label="Tiền lẻ để lại cho ngày mai"
            hint="Để trống = giữ bằng tiền lẻ đầu ngày"
            value={nextFloat}
            placeholder={openingFloat !== null ? openingFloat.toLocaleString("vi-VN") : undefined}
            onChange={setNextFloat}
          />
          <div className="rounded-2xl bg-coral-soft px-4 py-3 text-[#712b13]">
            <p className="text-xs text-coral-dark">Tiền mặt mang về</p>
            <p className="text-2xl font-bold tracking-tight">{formatVND(r.handover)}</p>
            <p className="text-xs text-coral-dark">
              Đếm được {formatVND(countedCash ?? 0)} − để lại {formatVND(r.nextFloat)}
            </p>
          </div>
        </div>
        <label htmlFor="closing-note" className="mt-3 block text-sm font-medium text-ink-soft">
          Ghi chú
        </label>
        <textarea
          id="closing-note"
          value={note}
          maxLength={500}
          rows={2}
          placeholder="Lý do chênh lệch, khoản chi…"
          onChange={(e) => setNote(e.target.value)}
          className="mt-1 w-full resize-y rounded-xl bg-canvas px-3 py-2 text-sm placeholder:text-ink-soft/60 focus:ring-2 focus:ring-forest-3/40 focus:outline-none"
        />

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div
            role="status"
            className={cn(
              "flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 py-2.5 text-sm",
              !ready && "bg-canvas text-ink-soft",
              ready && matched && "bg-[#eaf3de] text-[#27500a]",
              ready && !matched && r.loss < 0 && "bg-[#fcebeb] text-[#791f1f]",
              ready && !matched && r.loss === 0 && "bg-[#faeeda] text-[#633806]",
            )}
          >
            {ready && matched ? <CheckCircle2 className="size-4 shrink-0" /> : <AlertTriangle className="size-4 shrink-0" />}
            <span>
              {!ready
                ? "Nhập tiền lẻ đầu ngày, tiền mặt đếm được và tiền ngân hàng báo nhận để chốt."
                : matched
                  ? "Tiền mặt và chuyển khoản đều khớp."
                  : r.loss < 0
                    ? `Bị thiếu ${formatVND(-r.loss)} — vẫn chốt được, nhớ ghi rõ lý do.`
                    : "Tiền thực tế nhiều hơn tính toán — vẫn chốt được, nhớ ghi chú lý do."}
            </span>
          </div>
          <button
            onClick={submit}
            disabled={!ready || pending}
            className="press inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-coral px-5 font-semibold text-white hover:bg-coral-dark disabled:opacity-50"
          >
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
            {closing ? "Chốt lại" : "Chốt ngày"}
          </button>
        </div>
        {closing && (
          <p className="mt-2 text-xs text-ink-soft">
            Đã chốt lúc {new Date(closing.updatedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}. Sửa số rồi bấm “Chốt lại” nếu cần.
          </p>
        )}
      </section>
    </div>
  );
}

function CardHead({
  id,
  icon,
  iconCls,
  title,
  children,
}: {
  id: string;
  icon: React.ReactNode;
  iconCls: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex items-center gap-2.5">
      <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl", iconCls)}>{icon}</span>
      <h3 id={id} className="flex-1 text-base font-semibold">
        {title}
      </h3>
      {children}
    </div>
  );
}

/** Nhãn Khớp / Thiếu / Dư. `prefix` (vd. "TM", "CK") dùng trong danh sách các ngày đã chốt. */
export function DiffPill({ diff, prefix }: { diff: number; prefix?: string }) {
  const cls = diff === 0 ? "bg-[#eaf3de] text-[#27500a]" : diff < 0 ? "bg-[#fcebeb] text-[#a32d2d]" : "bg-[#faeeda] text-[#854f0b]";
  const text = diff === 0 ? "Khớp" : `${diff < 0 ? "Thiếu" : "Dư"} ${formatVND(Math.abs(diff))}`;
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", cls)}>
      {prefix && <span className="mr-1 opacity-70">{prefix}</span>}
      {text}
    </span>
  );
}

function Formula({ rows, total }: { rows: [string, string, string?][]; total: [string, string] }) {
  return (
    <dl className="rounded-2xl bg-canvas px-4 py-3 text-sm">
      {rows.map(([k, v, cls]) => (
        <div key={k} className="flex justify-between py-0.5">
          <dt className="text-ink-soft">{k}</dt>
          <dd className={cn("font-medium", cls)}>{v}</dd>
        </div>
      ))}
      <div className="mt-1 flex justify-between border-t border-ink/10 pt-1.5">
        <dt className="font-semibold">{total[0]}</dt>
        <dd className="font-bold">{total[1]}</dd>
      </div>
    </dl>
  );
}

/** Ô nhập tiền: chỉ nhận số, hiện dấu chấm phân cách hàng nghìn. Rỗng = null. */
function MoneyField({
  label,
  hint,
  value,
  onChange,
  placeholder,
  strong,
  tint = "bg-canvas",
}: {
  label: string;
  hint?: string;
  value: number | null;
  onChange: (v: number | null) => void;
  placeholder?: string;
  strong?: boolean;
  tint?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={cn("block text-sm", strong ? "font-semibold text-ink" : "font-medium text-ink-soft")}>
        {label}
      </label>
      <div className={cn("mt-1 flex h-11 items-center rounded-xl px-3 focus-within:ring-2 focus-within:ring-forest-3/40", tint)}>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          placeholder={placeholder ?? "0"}
          value={value === null ? "" : value.toLocaleString("vi-VN")}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, "").slice(0, 11);
            onChange(digits ? Number(digits) : null);
          }}
          className="h-full w-full min-w-0 bg-transparent text-right text-base font-semibold placeholder:text-ink/30 focus:outline-none"
        />
        <span className="ml-1 text-ink-soft">đ</span>
      </div>
      {hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}
