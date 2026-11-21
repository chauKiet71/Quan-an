import "server-only";
import { EventEmitter } from "node:events";
import { Client } from "pg";
import { directDatabaseUrl } from "@/lib/db-url";

/**
 * Realtime qua Postgres LISTEN/NOTIFY: mọi instance Next.js cùng LISTEN một kênh,
 * nên sự kiện phát ra ở instance này đến được SSE client ở instance khác.
 *
 * Sự kiện chỉ là tín hiệu "có thay đổi" (nhỏ, < 8KB); client tự tải lại dữ liệu.
 *   r:{restaurantId} — màn hình chủ quán
 *   t:{tableId}      — điện thoại của khách ngồi bàn đó
 */

const CHANNEL = "quanan_events";

export type RealtimeEvent = {
  topic: string;
  type:
    | "round_added"
    | "item_removed"
    | "item_status"
    | "checkout_requested"
    | "bill_paid"
    | "bill_reopened"
    | "payment_method";
  tableName?: string;
  /** round_added: đợt gọi món vừa tạo — để máy quầy tự in phiếu bếp. */
  roundId?: string;
};

type State = { emitter: EventEmitter; client?: Client; connecting?: Promise<void> };
const g = globalThis as unknown as { __quananRealtime?: State };
const state: State = (g.__quananRealtime ??= { emitter: new EventEmitter() });
state.emitter.setMaxListeners(0);

async function ensureListener() {
  if (state.client) return;
  if (state.connecting) return state.connecting;
  state.connecting = (async () => {
    // LISTEN cần một phiên kết nối giữ nguyên → phải dùng chuỗi DIRECT, không qua pooler của Neon.
    const client = new Client({
      connectionString: directDatabaseUrl(),
      connectionTimeoutMillis: 15_000,
      keepAlive: true,
    });
    client.on("notification", (msg) => {
      if (msg.channel !== CHANNEL || !msg.payload) return;
      try {
        const event = JSON.parse(msg.payload) as RealtimeEvent;
        state.emitter.emit(event.topic, event);
      } catch {
        /* bỏ qua payload hỏng */
      }
    });
    const reset = () => {
      state.client = undefined;
      client.removeAllListeners();
      client.end().catch(() => {});
      // Kết nối lại cho các subscriber hiện có
      if (state.emitter.eventNames().length > 0) setTimeout(() => ensureListener().catch(() => {}), 2000);
    };
    client.on("error", reset);
    client.on("end", () => {
      if (state.client === client) reset();
    });
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
    state.client = client;
  })().finally(() => {
    state.connecting = undefined;
  });
  return state.connecting;
}

export async function subscribe(topic: string, handler: (e: RealtimeEvent) => void) {
  await ensureListener();
  state.emitter.on(topic, handler);
  return () => {
    state.emitter.off(topic, handler);
  };
}

export async function publish(events: RealtimeEvent | RealtimeEvent[]) {
  const list = Array.isArray(events) ? events : [events];
  try {
    const { db } = await import("@/lib/db");
    for (const e of list) {
      await db.$executeRaw`SELECT pg_notify(${CHANNEL}, ${JSON.stringify(e)})`;
    }
  } catch (err) {
    // Không để lỗi realtime làm hỏng thao tác chính; client còn polling dự phòng.
    console.error("[realtime] publish failed", err);
  }
}

export const topics = {
  restaurant: (id: string) => `r:${id}`,
  table: (id: string) => `t:${id}`,
};
