import type { Metadata } from "next";
import { db } from "@/lib/db";
import { requireRolePage, getOwnerRestaurant } from "@/lib/auth";
import { MenuManager } from "@/components/owner/menu-manager";

export const metadata: Metadata = { title: "Menu" };

export default async function OwnerMenuPage() {
  const user = await requireRolePage("OWNER");
  const restaurant = (await getOwnerRestaurant(user.id))!;
  const [categories, items] = await Promise.all([
    db.category.findMany({ where: { restaurantId: restaurant.id }, orderBy: { sortOrder: "asc" } }),
    db.menuItem.findMany({
      where: { restaurantId: restaurant.id },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      include: { optionGroups: { orderBy: { sortOrder: "asc" }, include: { options: { orderBy: { sortOrder: "asc" } } } } },
    }),
  ]);

  return (
    <>
      <MenuManager
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      items={items.map((i) => ({
        id: i.id,
        name: i.name,
        description: i.description,
        price: i.price,
        imageUrl: i.imageUrl,
        available: i.available,
        categoryId: i.categoryId,
        optionGroups: i.optionGroups.map((g) => ({
          name: g.name,
          minSelect: g.minSelect,
          maxSelect: g.maxSelect,
          options: g.options.map((o) => ({ name: o.name, priceDelta: o.priceDelta })),
        })),
      }))}
      />
    </>
  );
}
