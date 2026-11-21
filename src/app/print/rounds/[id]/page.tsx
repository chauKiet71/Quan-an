import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOwnerRestaurant, requireRolePage } from "@/lib/auth";
import { getKitchenTicket } from "@/server/print-jobs";
import { DocPaper } from "@/components/print/doc-paper";
import { kitchenTicketDoc } from "@/lib/printer/document";
import { parseReceiptWidth } from "@/lib/receipt";

export const metadata: Metadata = { title: "In phiếu bếp" };
export const dynamic = "force-dynamic";

/** Phiếu bếp của 1 đợt gọi món — in qua hộp thoại của trình duyệt. */
export default async function PrintRoundPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ w?: string }>;
}) {
  const [{ id }, { w }] = await Promise.all([params, searchParams]);
  const user = await requireRolePage("OWNER");
  const restaurant = await getOwnerRestaurant(user.id);
  if (!restaurant) notFound();
  const ticket = await getKitchenTicket(restaurant.id, id);
  if (!ticket) notFound();
  return <DocPaper doc={kitchenTicketDoc(ticket)} width={parseReceiptWidth(w)} />;
}
