"use client";

import { useMemo, useState } from "react";
import { Check, Loader2, Minus, Plus } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { FoodThumb } from "@/components/food-thumb";
import { cn, formatVND } from "@/lib/utils";
import type { CartLine, MenuItemView } from "./types";

function defaultSelection(item: MenuItemView) {
  // Nhóm bắt buộc chọn 1 → chọn sẵn lựa chọn đầu tiên cho nhanh.
  const sel: Record<string, string[]> = {};
  for (const g of item.optionGroups) {
    sel[g.id] = g.minSelect >= 1 && g.maxSelect === 1 && g.options[0] ? [g.options[0].id] : [];
  }
  return sel;
}

type ItemFormProps = {
  item: MenuItemView;
  onAdd: (line: Omit<CartLine, "key">) => void;
  /** Đang gửi món cho quán. */
  sending?: boolean;
  /** Lý do không gọi được (bàn đã tính tiền / quán tạm nghỉ) — null nếu gọi được. */
  blockedReason?: string | null;
};

export function ItemSheet({
  item,
  onClose,
  ...rest
}: Omit<ItemFormProps, "item"> & { item: MenuItemView | null; onClose: () => void }) {
  return (
    <Sheet plain open={!!item} onClose={onClose} title={item?.name ?? ""}>
      {item && <ItemForm key={item.id} item={item} {...rest} />}
    </Sheet>
  );
}

function ItemForm({ item, onAdd, sending, blockedReason }: ItemFormProps) {
  const [selected, setSelected] = useState<Record<string, string[]>>(() => defaultSelection(item));
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");

  const toggle = (groupId: string, optionId: string, max: number) => {
    setSelected((prev) => {
      const cur = prev[groupId] ?? [];
      if (cur.includes(optionId)) return { ...prev, [groupId]: cur.filter((x) => x !== optionId) };
      if (max === 1) return { ...prev, [groupId]: [optionId] };
      if (cur.length >= max) return prev;
      return { ...prev, [groupId]: [...cur, optionId] };
    });
  };

  const { unitPrice, missing, labels, optionIds } = useMemo(() => {
    let price = item.price;
    const labels: string[] = [];
    const optionIds: string[] = [];
    let missing: string | null = null;
    for (const g of item.optionGroups) {
      const ids = selected[g.id] ?? [];
      if (ids.length < g.minSelect && !missing) missing = g.name;
      for (const o of g.options) {
        if (ids.includes(o.id)) {
          price += o.priceDelta;
          labels.push(o.name);
          optionIds.push(o.id);
        }
      }
    }
    return { unitPrice: price, missing, labels, optionIds };
  }, [item, selected]);

  const fullNote = note.trim();

  return (
    <div className="space-y-5 pb-2">
      <div className="-mx-5 -mt-1">
        <FoodThumb plain name={item.name} hint={item.categoryName} imageUrl={item.imageUrl} className="aspect-[16/9] w-full rounded-none" />
      </div>
      <div>
        <p className="text-lg font-bold text-tomato-dark">{formatVND(item.price)}</p>
        {item.description && <p className="mt-0.5 text-sm text-ink-soft">{item.description}</p>}
      </div>

      {item.optionGroups.map((g) => {
        const ids = selected[g.id] ?? [];
        const single = g.maxSelect === 1;
        return (
          <fieldset key={g.id}>
            <legend className="mb-2 flex items-center gap-2 text-sm font-semibold">
              {g.name}
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-medium",
                  g.minSelect > 0 ? "bg-tomato/10 text-tomato-dark" : "bg-ink/5 text-ink-soft",
                )}
              >
                {g.minSelect > 0 ? "Bắt buộc" : `Tối đa ${g.maxSelect}`}
              </span>
            </legend>
            <div className="space-y-2" role={single ? "radiogroup" : "group"} aria-label={g.name}>
              {g.options.map((o) => {
                const on = ids.includes(o.id);
                const blocked = !on && !single && ids.length >= g.maxSelect;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role={single ? "radio" : "checkbox"}
                    aria-checked={on}
                    disabled={blocked}
                    onClick={() => toggle(g.id, o.id, g.maxSelect)}
                    className={cn(
                      "flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border px-3.5 text-left text-[15px] transition-colors disabled:opacity-40",
                      on ? "border-tomato bg-tomato/[0.07]" : "border-ink/10 hover:border-ink/25",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-5 shrink-0 place-items-center transition-colors",
                          single ? "rounded-full" : "rounded-md",
                          on ? (single ? "border-[6px] border-tomato" : "bg-tomato text-white") : "border-[1.5px] border-ink/30",
                        )}
                      >
                        {on && !single && <Check className="size-3.5" strokeWidth={3} />}
                      </span>
                      {o.name}
                    </span>
                    <span className="text-sm text-ink/45">{o.priceDelta > 0 ? `+${formatVND(o.priceDelta)}` : ""}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        );
      })}

      <div>
        <label htmlFor="item-note" className="mb-2 block text-sm font-semibold">
          Ghi chú cho quán <span className="font-normal text-ink/45">· tùy chọn</span>
        </label>
        <input
          id="item-note"
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, 200))}
          placeholder="VD: ít đá, không hành"
          className="h-11 w-full rounded-xl border border-ink/10 px-3.5 text-[15px] placeholder:text-ink/40 focus:border-tomato focus:outline-none"
        />
      </div>

      <div className="sticky bottom-0 -mx-5 flex items-center gap-3 bg-paper px-5 pt-3">
        <div className="flex h-12 items-center gap-1 rounded-xl bg-cream px-1">
          <button
            type="button"
            aria-label="Giảm"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="grid size-10 place-items-center rounded-lg bg-paper text-ink-soft"
          >
            <Minus className="size-4" />
          </button>
          <span className="w-7 text-center text-[15px] font-semibold" aria-live="polite">
            {qty}
          </span>
          <button
            type="button"
            aria-label="Tăng"
            onClick={() => setQty((q) => Math.min(50, q + 1))}
            className="grid size-10 place-items-center rounded-lg bg-tomato text-white"
          >
            <Plus className="size-4" strokeWidth={2.5} />
          </button>
        </div>
        <button
          type="button"
          className="press inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-2 truncate rounded-xl bg-tomato px-3 text-[15px] font-semibold text-white hover:bg-tomato-dark disabled:bg-ink/15 disabled:text-ink/50"
          disabled={!!missing || !!blockedReason || sending}
          aria-busy={sending || undefined}
          onClick={() =>
            onAdd({ menuItemId: item.id, name: item.name, quantity: qty, optionIds, optionLabels: labels, unitPrice, note: fullNote || undefined })
          }
        >
          {sending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {blockedReason ?? (missing ? `Chọn ${missing}` : sending ? "Đang gửi…" : `Thêm · ${formatVND(unitPrice * qty)}`)}
        </button>
      </div>
    </div>
  );
}
