import type { Metadata } from "next";
import { requireRolePage, getOwnerRestaurant } from "@/lib/auth";
import { SettingsForm } from "@/components/owner/settings-form";
import { PrinterSettings } from "@/components/owner/printer-settings";
import { PushSettings } from "@/components/owner/push-settings";
import { vapidPublicKey } from "@/server/push-service";

export const metadata: Metadata = { title: "Cài đặt" };

export default async function OwnerSettingsPage() {
  const user = await requireRolePage("OWNER");
  const r = (await getOwnerRestaurant(user.id))!;
  return (
    <div className="max-w-2xl">
      <h2 className="mb-5 text-3xl font-extrabold">Cài đặt</h2>
      <SettingsForm
        restaurant={{
          name: r.name,
          address: r.address,
          phone: r.phone,
          bankBin: r.bankBin,
          bankAccountNo: r.bankAccountNo,
          bankAccountName: r.bankAccountName,
        }}
      />
      <div className="mt-6">
        <PushSettings vapidKey={vapidPublicKey()} />
      </div>
      <div className="mt-6">
        <PrinterSettings />
      </div>
    </div>
  );
}
