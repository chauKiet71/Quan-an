import type { Metadata } from "next";
import { requireRolePage, getOwnerRestaurant } from "@/lib/auth";
import { getKitchenItems } from "@/server/bill-service";
import { KitchenBoard, type KitchenItemView } from "@/components/owner/kitchen-board";
import type { SelectedOption } from "@/lib/pricing";
import { KeepAwakeButton } from "@/components/owner/keep-awake";

export const metadata: Metadata = { title: "Bếp" };

export default async function KitchenPage() {
  const user = await requireRolePage("OWNER");
  const restaurant = (await getOwnerRestaurant(user.id))!;
  const items = restaurant.status === "ACTIVE" ? await getKitchenItems(restaurant.id) : [];

  const view: KitchenItemView[] = items
    .filter((i) => i.status !== "CANCELLED")
    .map((i) => ({
      id: i.id,
      billId: i.bill.id,
      tableName: i.bill.table.name,
      seq: i.round.seq,
      roundNote: i.round.note,
      name: i.nameSnapshot,
      quantity: i.quantity,
      options: (i.selectedOptions as SelectedOption[]).map((o) => o.option),
      note: i.note,
      status: i.status as KitchenItemView["status"],
      createdAt: i.createdAt.toISOString(),
    }));

  return (
    <>
      <div className="mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-2xl font-bold">Bếp</h2>
          <KeepAwakeButton />
        </div>
        <p className="text-sm text-ink-soft">Món mới hiện ra tự động, đợt gọi sớm nhất lên đầu. Bấm “Nhận làm” khi bắt đầu — lúc đó khách không xóa món được nữa.</p>
      </div>
      <KitchenBoard items={view} />
    </>
  );
}
