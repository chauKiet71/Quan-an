"use client";

import { useRef, useState, useTransition } from "react";
import { Check, Eye, EyeOff, ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { FoodThumb } from "@/components/food-thumb";
import {
  deleteCategoryAction,
  deleteMenuItemAction,
  saveCategoryAction,
  saveMenuItemAction,
  toggleItemAvailableAction,
} from "@/server/actions/owner";
import { cn, formatVND } from "@/lib/utils";

type Opt = { name: string; priceDelta: number };
type Group = { name: string; minSelect: number; maxSelect: number; options: Opt[] };
export type ItemRow = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  available: boolean;
  categoryId: string | null;
  optionGroups: Group[];
};
export type CategoryRow = { id: string; name: string };

export function MenuManager({ categories, items }: { categories: CategoryRow[]; items: ItemRow[] }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<ItemRow | "new" | null>(null);
  const [newCat, setNewCat] = useState("");
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  const sections = [
    ...categories.map((c) => ({ ...c, items: items.filter((i) => i.categoryId === c.id) })),
    { id: "", name: "Món khác (chưa có danh mục)", items: items.filter((i) => !i.categoryId) },
  ].filter((s) => s.id !== "" || s.items.length > 0);

  const call = (fn: () => Promise<{ ok: boolean; error?: string }>, success?: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) toast("error", res.error ?? "Lỗi");
      else if (success) toast("success", success);
    });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <h2 className="text-3xl font-extrabold">Menu</h2>
          <p className="text-ink-soft">{items.length} món · {categories.length} danh mục</p>
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus className="size-5" strokeWidth={3} /> Thêm món
        </Button>
      </div>

      <form
        className="pop flex flex-wrap items-center gap-3 rounded-3xl bg-paper p-4"
        onSubmit={(e) => {
          e.preventDefault();
          call(async () => {
            const r = await saveCategoryAction(newCat);
            if (r.ok) setNewCat("");
            return r;
          }, "Đã thêm danh mục");
        }}
      >
        <label htmlFor="new-cat" className="font-bold">
          Danh mục mới
        </label>
        <Input id="new-cat" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="VD: Trà sữa" className="h-11 max-w-xs flex-1" />
        <Button type="submit" variant="lime" loading={pending} disabled={!newCat.trim()}>
          Thêm
        </Button>
      </form>

      {sections.map((s) => (
        <section key={s.id || "none"}>
          <div className="mb-3 flex items-center gap-2">
            {renaming?.id === s.id ? (
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  call(async () => {
                    const r = await saveCategoryAction(renaming.name, s.id);
                    if (r.ok) setRenaming(null);
                    return r;
                  });
                }}
              >
                <Input value={renaming.name} onChange={(e) => setRenaming({ ...renaming, name: e.target.value })} className="h-10" aria-label="Tên danh mục" autoFocus />
                <Button type="submit" size="icon" variant="lime" aria-label="Lưu">
                  <Check className="size-5" />
                </Button>
                <Button size="icon" variant="white" aria-label="Hủy" onClick={() => setRenaming(null)}>
                  <X className="size-5" />
                </Button>
              </form>
            ) : (
              <>
                <h3 className="text-2xl font-extrabold">{s.name}</h3>
                {s.id && (
                  <>
                    <button onClick={() => setRenaming({ id: s.id, name: s.name })} aria-label={`Đổi tên ${s.name}`} className="grid size-9 place-items-center rounded-xl hover:bg-paper">
                      <Pencil className="size-4" />
                    </button>
                    <button
                      onClick={() => confirm(`Xóa danh mục "${s.name}"? Món bên trong sẽ chuyển sang "Món khác".`) && call(() => deleteCategoryAction(s.id), "Đã xóa danh mục")}
                      aria-label={`Xóa ${s.name}`}
                      className="grid size-9 place-items-center rounded-xl text-tomato-dark hover:bg-paper"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
          {s.items.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-ink/30 px-4 py-6 text-center font-semibold text-ink-soft">Chưa có món</p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {s.items.map((item) => (
                <li key={item.id} className={cn("pop flex gap-3 rounded-3xl bg-paper p-3", !item.available && "opacity-60")}>
                  <FoodThumb name={item.name} hint={s.name} imageUrl={item.imageUrl} className="w-20 shrink-0" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="leading-snug font-bold">{item.name}</p>
                    <p className="font-display font-extrabold">{formatVND(item.price)}</p>
                    {item.optionGroups.length > 0 && (
                      <p className="truncate text-xs text-ink-soft">{item.optionGroups.map((g) => g.name).join(" · ")}</p>
                    )}
                    <div className="mt-auto flex gap-1.5 pt-2">
                      <button
                        onClick={() => call(() => toggleItemAvailableAction(item.id), item.available ? "Đã đánh dấu hết món" : "Món đã có lại")}
                        className={cn("press flex h-8 items-center gap-1 rounded-lg border border-ink/10 px-2 text-xs font-bold", item.available ? "bg-lime" : "bg-paper")}
                      >
                        {item.available ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                        {item.available ? "Đang bán" : "Hết món"}
                      </button>
                      <button onClick={() => setEditing(item)} className="press flex h-8 items-center gap-1 rounded-lg border border-ink/10 bg-paper px-2 text-xs font-bold">
                        <Pencil className="size-3.5" /> Sửa
                      </button>
                      <button
                        onClick={() => confirm(`Xóa món "${item.name}"?`) && call(() => deleteMenuItemAction(item.id), "Đã xóa món")}
                        aria-label={`Xóa ${item.name}`}
                        className="press ml-auto grid size-8 place-items-center rounded-lg border border-ink/10 bg-paper text-tomato-dark"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Thêm món" : "Sửa món"} className="sm:max-w-2xl">
        {editing !== null && (
          <ItemForm key={editing === "new" ? "new" : editing.id} item={editing === "new" ? null : editing} categories={categories} onDone={() => setEditing(null)} />
        )}
      </Sheet>
    </div>
  );
}

function ItemForm({ item, categories, onDone }: { item: ItemRow | null; categories: CategoryRow[]; onDone: () => void }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [groups, setGroups] = useState<Group[]>(item?.optionGroups ?? []);
  const [preview, setPreview] = useState<string | null>(item?.imageUrl ?? null);
  const fileRef = useRef<HTMLInputElement>(null);

  const updateGroup = (gi: number, patch: Partial<Group>) => setGroups((gs) => gs.map((g, i) => (i === gi ? { ...g, ...patch } : g)));
  const updateOpt = (gi: number, oi: number, patch: Partial<Opt>) =>
    setGroups((gs) => gs.map((g, i) => (i === gi ? { ...g, options: g.options.map((o, j) => (j === oi ? { ...o, ...patch } : o)) } : g)));

  return (
    <form
      className="space-y-4 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set("optionGroups", JSON.stringify(groups));
        if (item) fd.set("id", item.id);
        start(async () => {
          const res = await saveMenuItemAction(fd);
          if (!res.ok) return toast("error", res.error);
          toast("success", item ? "Đã lưu món" : "Đã thêm món");
          onDone();
        });
      }}
    >
      <div className="flex gap-4">
        <button type="button" onClick={() => fileRef.current?.click()} className="relative w-28 shrink-0" aria-label="Chọn ảnh món">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="aspect-square w-full rounded-2xl border border-ink/10 object-cover" />
          ) : (
            <div className="grid aspect-square place-items-center rounded-2xl border border-dashed border-ink/10 bg-paper">
              <ImagePlus className="size-8" />
            </div>
          )}
          <span className="absolute -right-2 -bottom-2 rounded-full border border-ink/10 bg-sun px-2 text-xs font-bold">Ảnh</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          name="image"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setPreview(URL.createObjectURL(f));
          }}
        />
        <div className="flex-1 space-y-3">
          <Field label="Tên món" htmlFor="name">
            <Input id="name" name="name" defaultValue={item?.name} required maxLength={80} />
          </Field>
          <Field label="Giá (đ)" htmlFor="price">
            <Input id="price" name="price" type="number" inputMode="numeric" min={0} step={1000} defaultValue={item?.price ?? ""} required />
          </Field>
        </div>
      </div>
      <Field label="Mô tả" htmlFor="description">
        <Textarea id="description" name="description" defaultValue={item?.description ?? ""} maxLength={300} className="min-h-16" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Danh mục" htmlFor="categoryId">
          <Select id="categoryId" name="categoryId" defaultValue={item?.categoryId ?? categories[0]?.id ?? ""}>
            <option value="">— Món khác —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Trạng thái" htmlFor="available">
          <Select id="available" name="available" defaultValue={item?.available === false ? "false" : "true"}>
            <option value="true">Đang bán</option>
            <option value="false">Hết món</option>
          </Select>
        </Field>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold">Tùy chọn (size, đường, topping…)</h3>
          <Button size="sm" variant="lime" onClick={() => setGroups((g) => [...g, { name: "", minSelect: 1, maxSelect: 1, options: [{ name: "", priceDelta: 0 }] }])}>
            <Plus className="size-4" /> Nhóm
          </Button>
        </div>
        {groups.map((g, gi) => (
          <div key={gi} className="space-y-2 rounded-2xl border border-ink/10 bg-paper p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Input value={g.name} onChange={(e) => updateGroup(gi, { name: e.target.value })} placeholder="Tên nhóm, VD: Size" aria-label="Tên nhóm" className="h-10 min-w-36 flex-1" />
              <label className="flex items-center gap-1 text-sm font-bold">
                Bắt buộc
                <input
                  type="checkbox"
                  checked={g.minSelect > 0}
                  onChange={(e) => updateGroup(gi, { minSelect: e.target.checked ? 1 : 0 })}
                  className="size-5 accent-[var(--color-ink)]"
                />
              </label>
              <label className="flex items-center gap-1 text-sm font-bold">
                Chọn tối đa
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={g.maxSelect}
                  onChange={(e) => updateGroup(gi, { maxSelect: Math.max(1, Number(e.target.value) || 1) })}
                  className="h-10 w-16 px-2"
                />
              </label>
              <button type="button" onClick={() => setGroups((gs) => gs.filter((_, i) => i !== gi))} aria-label="Xóa nhóm" className="grid size-10 place-items-center rounded-xl text-tomato-dark hover:bg-cream">
                <Trash2 className="size-4" />
              </button>
            </div>
            {g.options.map((o, oi) => (
              <div key={oi} className="flex items-center gap-2 pl-3">
                <Input value={o.name} onChange={(e) => updateOpt(gi, oi, { name: e.target.value })} placeholder="Lựa chọn, VD: L" aria-label="Tên lựa chọn" className="h-10 flex-1" />
                <span className="text-sm font-bold">+</span>
                <Input
                  type="number"
                  min={0}
                  step={1000}
                  value={o.priceDelta}
                  onChange={(e) => updateOpt(gi, oi, { priceDelta: Math.max(0, Number(e.target.value) || 0) })}
                  aria-label="Giá thêm"
                  className="h-10 w-28 px-2"
                />
                <button
                  type="button"
                  onClick={() => updateGroup(gi, { options: g.options.filter((_, j) => j !== oi) })}
                  aria-label="Xóa lựa chọn"
                  className="grid size-10 place-items-center rounded-xl hover:bg-cream"
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => updateGroup(gi, { options: [...g.options, { name: "", priceDelta: 0 }] })} className="ml-3 text-sm font-bold underline underline-offset-4">
              + Thêm lựa chọn
            </button>
          </div>
        ))}
      </div>

      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {item ? "Lưu món" : "Thêm món vào menu"}
      </Button>
    </form>
  );
}
