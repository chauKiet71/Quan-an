import { getCurrentUser, getOwnerRestaurant } from "@/lib/auth";
import { getBillForOwner } from "@/server/bill-service";
import { buildReceiptJob } from "@/server/print-jobs";

export const dynamic = "force-dynamic";

/** Dữ liệu hóa đơn (JSON) để trình duyệt tự dựng lệnh ESC/POS gửi thẳng tới máy in. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user || user.role !== "OWNER") return Response.json({ error: "Unauthorized" }, { status: 401 });
  const restaurant = await getOwnerRestaurant(user.id);
  if (!restaurant) return Response.json({ error: "Not found" }, { status: 404 });
  const bill = await getBillForOwner(restaurant.id, (await params).id);
  if (!bill) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json(buildReceiptJob(restaurant, bill), { headers: { "Cache-Control": "no-store" } });
}
