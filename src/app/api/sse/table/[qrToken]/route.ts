import { db } from "@/lib/db";
import { topics } from "@/lib/realtime";
import { sseResponse } from "@/lib/sse";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: Promise<{ qrToken: string }> }) {
  const { qrToken } = await params;
  const table = await db.table.findUnique({ where: { qrToken }, select: { id: true, active: true } });
  if (!table || !table.active) return new Response("Not found", { status: 404 });
  return sseResponse(request, topics.table(table.id));
}
