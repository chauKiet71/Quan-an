import { getCurrentUser, getOwnerRestaurant } from "@/lib/auth";
import { getKitchenTicket } from "@/server/print-jobs";

export const dynamic = "force-dynamic";

/** Phiếu bếp của 1 đợt gọi món (JSON) để in ESC/POS. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "OWNER") return Response.json({ error: "Unauthorized" }, { status: 401 });
  const restaurant = await getOwnerRestaurant(user.id);
  if (!restaurant) return Response.json({ error: "Not found" }, { status: 404 });
  const ticket = await getKitchenTicket(restaurant.id, (await params).id);
  if (!ticket) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(ticket, { headers: { "Cache-Control": "no-store" } });
}
