import type { Metadata } from "next";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { db } from "@/lib/db";
import { requireRolePage, getOwnerRestaurant } from "@/lib/auth";
import { QrManager } from "@/components/owner/qr-manager";
import { OwnerSubTabs, TABLE_TABS } from "@/components/owner/owner-nav";

export const metadata: Metadata = { title: "QR bàn" };

async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

export default async function OwnerQrPage() {
  const user = await requireRolePage("OWNER");
  const restaurant = (await getOwnerRestaurant(user.id))!;
  const tables = await db.table.findMany({
    where: { restaurantId: restaurant.id },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  const base = await baseUrl();

  const view = await Promise.all(
    tables.map(async (t) => {
      const url = `${base}/t/${t.qrToken}`;
      return {
        id: t.id,
        name: t.name,
        active: t.active,
        url,
        qrDataUrl: await QRCode.toDataURL(url, { margin: 1, width: 512, color: { dark: "#16130f", light: "#ffffff" } }),
      };
    }),
  );

  return (
    <>
      <OwnerSubTabs tabs={TABLE_TABS} />
      <QrManager restaurantName={restaurant.name} tables={view} />
    </>
  );
}
