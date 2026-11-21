import "server-only";
import webpush, { WebPushError } from "web-push";
import { db } from "@/lib/db";

/**
 * Web Push cho chủ quán: báo đơn mới / bàn đòi tính tiền kể cả khi điện thoại tắt màn hình.
 * Cần VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (tạo: `npx web-push generate-vapid-keys`) và VAPID_SUBJECT.
 * Thiếu khóa → bỏ qua êm, app vẫn chạy (chỉ không có push).
 */

export type PushPayload = {
  title: string;
  body: string;
  /** Trang mở khi bấm thông báo. */
  url: string;
  /** Cùng tag thì thông báo mới thay thông báo cũ. */
  tag?: string;
  /** Việc gấp (đòi tính tiền): giữ trên màn hình, rung dài hơn. */
  urgent?: boolean;
};

let configured: boolean | null = null;

export function vapidPublicKey() {
  return process.env.VAPID_PUBLIC_KEY ?? "";
}

function ensureConfigured() {
  if (configured !== null) return configured;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    console.warn("[push] Thiếu VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY — bỏ qua Web Push");
    return (configured = false);
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);
  return (configured = true);
}

export function pushEnabled() {
  return ensureConfigured();
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string };

async function sendTo(subs: Sub[], payload: PushPayload) {
  if (subs.length === 0 || !ensureConfigured()) return { sent: 0, removed: 0 };
  const body = JSON.stringify(payload);
  const dead: string[] = [];
  let sent = 0;
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          // urgency "high" để Android đánh thức máy đang ngủ (Doze) giao ngay.
          urgency: "high",
          // Quá 10 phút máy vẫn chưa nhận (mất mạng) thì bỏ, không báo muộn.
          TTL: 600,
          timeout: 8000,
        });
        sent++;
      } catch (e) {
        // 404/410: thiết bị đã gỡ quyền / hết hạn → xóa khỏi danh sách.
        if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) dead.push(s.id);
        else console.error("[push] gửi lỗi", e instanceof WebPushError ? `${e.statusCode} ${e.body}` : e);
      }
    }),
  );
  if (dead.length) await db.pushSubscription.deleteMany({ where: { id: { in: dead } } });
  return { sent, removed: dead.length };
}

const SUB_SELECT = { id: true, endpoint: true, p256dh: true, auth: true } as const;

/** Gửi tới mọi thiết bị đã bật thông báo của quán. Không bao giờ ném lỗi (không làm hỏng thao tác của khách). */
export async function pushToRestaurant(restaurantId: string, payload: PushPayload) {
  try {
    if (!ensureConfigured()) return;
    const subs = await db.pushSubscription.findMany({ where: { restaurantId }, select: SUB_SELECT });
    await sendTo(subs, payload);
  } catch (e) {
    console.error("[push] pushToRestaurant", e);
  }
}

/** Gửi thử tới đúng 1 thiết bị (nút "Gửi thử" trong Cài đặt). */
export async function pushToEndpoint(restaurantId: string, endpoint: string, payload: PushPayload) {
  const subs = await db.pushSubscription.findMany({ where: { restaurantId, endpoint }, select: SUB_SELECT });
  return sendTo(subs, payload);
}

/** Thông báo khi bàn gọi đợt món mới, vd. "Phở bò ×2, Trà đá ×2". */
export async function notifyRoundAdded(input: { restaurantId: string; roundId: string; tableName: string }) {
  try {
    const items = await db.orderItem.findMany({
      where: { roundId: input.roundId },
      select: { nameSnapshot: true, quantity: true, note: true },
      orderBy: { createdAt: "asc" },
    });
    const parts = items.map((i) => `${i.nameSnapshot} ×${i.quantity}`);
    const shown = parts.slice(0, 4).join(", ") + (parts.length > 4 ? ` và ${parts.length - 4} món khác` : "");
    const hasNote = items.some((i) => i.note);
    await pushToRestaurant(input.restaurantId, {
      title: `${input.tableName} gọi món mới`,
      body: (shown || "Có đợt gọi món mới") + (hasNote ? " · có ghi chú" : ""),
      url: "/owner/kitchen",
      tag: `round:${input.roundId}`,
    });
  } catch (e) {
    console.error("[push] notifyRoundAdded", e);
  }
}

export async function notifyCheckoutRequested(input: {
  restaurantId: string;
  billId: string;
  tableName: string;
  total: number;
  method: "CASH" | "VIETQR" | null;
}) {
  const how = input.method === "CASH" ? "Tiền mặt" : input.method === "VIETQR" ? "Chuyển khoản" : "Chưa chọn cách trả";
  await pushToRestaurant(input.restaurantId, {
    title: `${input.tableName} muốn tính tiền`,
    body: `${how} · ${new Intl.NumberFormat("vi-VN").format(input.total)}đ`,
    url: `/owner/bills/${input.billId}`,
    tag: `checkout:${input.billId}`,
    urgent: true,
  });
}
