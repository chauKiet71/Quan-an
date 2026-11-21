"use client";

import { useState, useTransition } from "react";
import { Check, Pencil, Plus, Power, Printer, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { createTableAction, regenerateQrAction, renameTableAction, toggleTableActiveAction } from "@/server/actions/owner";
import { cn } from "@/lib/utils";

export type QrTable = { id: string; name: string; active: boolean; url: string; qrDataUrl: string };

export function QrManager({ restaurantName, tables }: { restaurantName: string; tables: QrTable[] }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [armed, setArmed] = useState<string | null>(null);

  const call = (fn: () => Promise<{ ok: boolean; error?: string }>, success?: string, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return toast("error", res.error ?? "Lỗi");
      after?.();
      if (success) toast("success", success);
    });

  return (
    <div>
      <div className="no-print mb-5 flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <h2 className="text-3xl font-extrabold">QR bàn</h2>
          <p className="text-ink-soft">In và dán lên bàn — khách quét là gọi món được ngay.</p>
        </div>
        <Button variant="dark" onClick={() => window.print()} disabled={tables.length === 0}>
          <Printer className="size-5" /> In tất cả
        </Button>
      </div>

      <form
        className="no-print pop mb-6 flex flex-wrap items-center gap-3 rounded-3xl bg-paper p-4"
        onSubmit={(e) => {
          e.preventDefault();
          call(() => createTableAction(name), "Đã thêm bàn", () => setName(""));
        }}
      >
        <label htmlFor="table-name" className="font-bold">
          Bàn mới
        </label>
        <Input id="table-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={`VD: Bàn ${tables.length + 1}`} className="h-11 max-w-xs flex-1" />
        <Button type="submit" variant="lime" loading={pending} disabled={!name.trim()}>
          <Plus className="size-4" /> Thêm
        </Button>
      </form>

      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-3 print:gap-4">
        {tables.map((t) => (
          <li key={t.id} className={cn("pop break-inside-avoid rounded-[2rem] bg-paper p-4 text-center print:shadow-none", !t.active && "opacity-50 print:hidden")}>
            <p className="text-xs font-bold tracking-wide text-ink-soft uppercase">{restaurantName}</p>
            {renaming?.id === t.id ? (
              <form
                className="no-print my-1 flex items-center gap-1"
                onSubmit={(e) => {
                  e.preventDefault();
                  call(() => renameTableAction(t.id, renaming.name), undefined, () => setRenaming(null));
                }}
              >
                <Input value={renaming.name} onChange={(e) => setRenaming({ ...renaming, name: e.target.value })} className="h-10" aria-label="Tên bàn" autoFocus />
                <Button type="submit" size="icon" variant="lime" aria-label="Lưu">
                  <Check className="size-4" />
                </Button>
                <Button size="icon" variant="white" aria-label="Hủy" onClick={() => setRenaming(null)}>
                  <X className="size-4" />
                </Button>
              </form>
            ) : (
              <p className="font-display text-3xl font-extrabold">{t.name}</p>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={t.qrDataUrl} alt={`QR gọi món ${t.name}`} className="mx-auto my-2 aspect-square w-full max-w-56 rounded-2xl border border-ink/10" />
            <p className="inline-block rounded-full bg-forest px-3.5 py-1 text-sm font-semibold text-white">Quét để gọi món</p>

            <div className="no-print mt-4 flex flex-wrap justify-center gap-1.5">
              <button onClick={() => setRenaming({ id: t.id, name: t.name })} className="press flex h-9 items-center gap-1 rounded-xl border border-ink/10 bg-paper px-2.5 text-xs font-bold">
                <Pencil className="size-3.5" /> Đổi tên
              </button>
              <button
                onClick={() => {
                  if (armed !== t.id) {
                    setArmed(t.id);
                    setTimeout(() => setArmed((a) => (a === t.id ? null : a)), 3000);
                    return;
                  }
                  setArmed(null);
                  call(() => regenerateQrAction(t.id), "Đã tạo QR mới — nhớ in lại nha");
                }}
                title="QR cũ sẽ không dùng được nữa"
                className={cn("press flex h-9 items-center gap-1 rounded-xl border border-ink/10 px-2.5 text-xs font-bold", armed === t.id ? "bg-tomato text-white" : "bg-paper")}
              >
                <RefreshCw className="size-3.5" /> {armed === t.id ? "QR cũ sẽ hỏng, chắc chưa?" : "Tạo QR mới"}
              </button>
              <button
                onClick={() => call(() => toggleTableActiveAction(t.id), t.active ? "Đã tạm ngưng bàn" : "Đã bật lại bàn")}
                className={cn("press flex h-9 items-center gap-1 rounded-xl border border-ink/10 px-2.5 text-xs font-bold", t.active ? "bg-paper" : "bg-lime")}
              >
                <Power className="size-3.5" /> {t.active ? "Ngưng" : "Bật lại"}
              </button>
            </div>
            <a href={t.url} target="_blank" rel="noreferrer" className="no-print mt-2 block truncate text-xs text-ink-soft underline">
              {t.url}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
