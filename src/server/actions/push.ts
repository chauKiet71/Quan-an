"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { requireOwner } from "@/lib/auth";
import { pushEnabled, pushToEndpoint } from "@/server/push-service";
import { run, UserFacingError } from "@/server/actions/result";

const endpoint = z.string().url().max(2000);
const subSchema = z.object({
  endpoint,
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Lưu thiết bị này để nhận Web Push của quán. Thiết bị đổi sang tài khoản khác thì chuyển theo. */
export async function savePushSubscriptionAction(sub: unknown, userAgent: string | null) {
  return run(async () => {
    const parsed = subSchema.safeParse(sub);
    if (!parsed.success) throw new UserFacingError("Đăng ký thông báo không hợp lệ");
    const { user, restaurant } = await requireOwner();
    const { endpoint, keys } = parsed.data;
    const data = {
      restaurantId: restaurant.id,
      userId: user.id,
      p256dh: keys.p256dh,
      auth: keys.auth,
      userAgent: userAgent?.slice(0, 300) ?? null,
    };
    await db.pushSubscription.upsert({ where: { endpoint }, create: { endpoint, ...data }, update: data });
    return undefined;
  });
}

export async function removePushSubscriptionAction(ep: string) {
  return run(async () => {
    if (!endpoint.safeParse(ep).success) throw new UserFacingError("Yêu cầu không hợp lệ");
    const { restaurant } = await requireOwner();
    await db.pushSubscription.deleteMany({ where: { endpoint: ep, restaurantId: restaurant.id } });
    return undefined;
  });
}

/** Gửi 1 thông báo thử tới chính thiết bị đang bấm. */
export async function sendTestPushAction(ep: string) {
  return run(async () => {
    if (!endpoint.safeParse(ep).success) throw new UserFacingError("Yêu cầu không hợp lệ");
    if (!pushEnabled()) throw new UserFacingError("Máy chủ chưa cấu hình khóa VAPID (xem .env.example)");
    const { restaurant } = await requireOwner();
    const res = await pushToEndpoint(restaurant.id, ep, {
      title: "Thông báo hoạt động rồi!",
      body: `${restaurant.name} sẽ nhận đơn mới ở đây, kể cả khi tắt màn hình.`,
      url: "/owner",
      tag: "test",
    });
    if (res.removed > 0) throw new UserFacingError("Thiết bị này đã hết hạn đăng ký. Bấm “Bật thông báo” lại nhé.");
    if (res.sent === 0) throw new UserFacingError("Chưa gửi được — thử bật lại thông báo.");
    return undefined;
  });
}
