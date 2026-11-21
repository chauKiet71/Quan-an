import type { Metadata } from "next";
import { QrCode, Store } from "lucide-react";
import { db } from "@/lib/db";
import { findTableByToken, getTableBill } from "@/server/bill-service";
import { MenuClient } from "@/components/menu/menu-client";
import { StateScreen } from "@/components/state-screen";
import type { CategoryView } from "@/components/menu/types";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ qrToken: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { qrToken } = await params;
  const table = await findTableByToken(qrToken);
  return { title: table ? `${table.restaurant.name} · ${table.name}` : "Menu" };
}

const itemInclude = {
  optionGroups: { orderBy: { sortOrder: "asc" as const }, include: { options: { orderBy: { sortOrder: "asc" as const } } } },
};

export default async function TableMenuPage({ params }: Params) {
  const { qrToken } = await params;
  const table = await findTableByToken(qrToken);

  if (!table || !table.active) {
    return (
      <StateScreen
        sticker={<QrCode className="size-14" />}
        title="QR này không dùng được"
        description="Mã QR đã cũ hoặc bàn đã ngừng phục vụ. Nhờ nhân viên quán giúp bạn nhé."
        tone="bubble"
      />
    );
  }
  if (table.restaurant.status !== "ACTIVE") {
    return (
      <StateScreen
        sticker={<Store className="size-14" />}
        title="Quán chưa mở trên app"
        description="Quán này hiện chưa nhận gọi món online."
      />
    );
  }

  const [categories, uncategorized, bill] = await Promise.all([
    db.category.findMany({
      where: { restaurantId: table.restaurantId },
      orderBy: { sortOrder: "asc" },
      include: { items: { orderBy: [{ available: "desc" }, { sortOrder: "asc" }], include: itemInclude } },
    }),
    db.menuItem.findMany({
      where: { restaurantId: table.restaurantId, categoryId: null },
      orderBy: [{ available: "desc" }, { sortOrder: "asc" }],
      include: itemInclude,
    }),
    getTableBill(table.id),
  ]);

  const toView = (name: string, items: (typeof uncategorized)[number][]) =>
    items.map((i) => ({
      id: i.id,
      name: i.name,
      description: i.description,
      price: i.price,
      imageUrl: i.imageUrl,
      available: i.available,
      categoryName: name,
      optionGroups: i.optionGroups.map((g) => ({
        id: g.id,
        name: g.name,
        minSelect: g.minSelect,
        maxSelect: g.maxSelect,
        options: g.options.map((o) => ({ id: o.id, name: o.name, priceDelta: o.priceDelta })),
      })),
    }));

  const view: CategoryView[] = categories
    .map((c) => ({ id: c.id, name: c.name, items: toView(c.name, c.items) }))
    .filter((c) => c.items.length > 0);
  if (uncategorized.length > 0) view.push({ id: "other", name: "Món khác", items: toView("Món khác", uncategorized) });

  const activeCount =
    bill?.rounds.reduce(
      (s, r) => s + r.items.filter((i) => i.status !== "CANCELLED").reduce((a, i) => a + i.quantity, 0),
      0,
    ) ?? 0;

  return (
    <MenuClient
      qrToken={qrToken}
      restaurantName={table.restaurant.name}
      tableName={table.name}
      isOpen={table.restaurant.isOpen}
      categories={view}
      bill={bill && bill.status !== "PAID" ? { status: bill.status, total: bill.total, activeCount } : null}
    />
  );
}
