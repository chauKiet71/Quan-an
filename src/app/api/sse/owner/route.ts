import { getCurrentUser, getOwnerRestaurant } from "@/lib/auth";
import { topics } from "@/lib/realtime";
import { sseResponse } from "@/lib/sse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Luồng sự kiện cho màn hình chủ quán — chỉ chủ của quán mới nghe được. */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "OWNER") return new Response("Unauthorized", { status: 401 });
  const restaurant = await getOwnerRestaurant(user.id);
  if (!restaurant) return new Response("Not found", { status: 404 });
  return sseResponse(request, topics.restaurant(restaurant.id));
}
