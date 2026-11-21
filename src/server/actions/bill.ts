"use server";

import { cookies } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { secureToken } from "@/lib/codes";
import { publish, topics } from "@/lib/realtime";
import { rateLimit } from "@/lib/rate-limit";
import { GUEST_COOKIE } from "@/lib/viewer";
import {
  addRound,
  choosePaymentMethod,
  removeItemByCustomer,
  requestCheckout,
} from "@/server/bill-service";
import { run, UserFacingError } from "@/server/actions/result";
import { notifyCheckoutRequested, notifyRoundAdded } from "@/server/push-service";


const lineSchema = z.object({
  menuItemId: z.string().min(1).max(40),
  quantity: z.number().int().min(1).max(50),
  optionIds: z.array(z.string().max(40)).max(20),
  note: z.string().max(200).optional(),
});

const token = z.string().min(4).max(64);

async function guestToken() {
  const store = await cookies();
  let t = store.get(GUEST_COOKIE)?.value;
  if (!t) {
    t = secureToken();
    store.set(GUEST_COOKIE, t, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  }
  return t;
}

export async function addRoundAction(qrToken: string, lines: unknown, note?: string) {
  return run(async () => {
    const parsed = z.object({ qrToken: token, lines: z.array(lineSchema).min(1).max(40), note: z.string().max(200).optional() }).safeParse({ qrToken, lines, note });
    if (!parsed.success) throw new UserFacingError("Giỏ món không hợp lệ");
    if (!rateLimit(`round:${qrToken}`, 8, 60_000)) throw new UserFacingError("Bạn gọi món hơi nhanh, đợi chút nhé");

    const user = await getCurrentUser();
    const res = await addRound({
      qrToken,
      lines: parsed.data.lines,
      note: parsed.data.note,
      customerId: user?.role === "CUSTOMER" ? user.id : null,
      guestToken: await guestToken(),
    });
    await publish([
      { topic: topics.restaurant(res.restaurantId), type: "round_added", tableName: res.tableName, roundId: res.roundId },
      { topic: topics.table(res.tableId), type: "round_added" },
    ]);
    // Web Push cho điện thoại chủ quán đang tắt màn hình — gửi sau khi trả kết quả, khách không phải chờ.
    after(() => notifyRoundAdded({ restaurantId: res.restaurantId, roundId: res.roundId, tableName: res.tableName }));
    return { seq: res.seq, total: res.total };
  });
}

export async function removeItemAction(qrToken: string, itemId: string) {
  return run(async () => {
    if (!token.safeParse(qrToken).success || typeof itemId !== "string") throw new UserFacingError("Yêu cầu không hợp lệ");
    const res = await removeItemByCustomer({ qrToken, itemId });
    await publish([
      { topic: topics.restaurant(res.restaurantId), type: "item_removed", tableName: res.tableName },
      { topic: topics.table(res.tableId), type: "item_removed" },
    ]);
    return undefined;
  });
}

const paymentSchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("CASH"), cashTendered: z.number().int().min(0).max(1_000_000_000) }),
  z.object({ method: z.literal("VIETQR") }),
]);
export type PaymentChoice = z.infer<typeof paymentSchema>;

function parsePayment(qrToken: string, choice: unknown) {
  const parsed = paymentSchema.safeParse(choice);
  if (!token.safeParse(qrToken).success || !parsed.success) throw new UserFacingError("Yêu cầu không hợp lệ");
  const c = parsed.data;
  return { method: c.method, cashTendered: c.method === "CASH" ? c.cashTendered : null };
}

export async function requestCheckoutAction(qrToken: string, choice: PaymentChoice) {
  return run(async () => {
    const pay = parsePayment(qrToken, choice);
    const res = await requestCheckout({ qrToken, ...pay });
    if (!res.already) {
      await publish([
        { topic: topics.restaurant(res.restaurantId), type: "checkout_requested", tableName: res.tableName },
        { topic: topics.table(res.tableId), type: "checkout_requested" },
      ]);
      const { restaurantId, billId, tableName, total, method } = res;
      after(() => notifyCheckoutRequested({ restaurantId, billId, tableName, total, method }));
    }
    return undefined;
  });
}

export async function choosePaymentAction(qrToken: string, choice: PaymentChoice) {
  return run(async () => {
    const pay = parsePayment(qrToken, choice);
    const res = await choosePaymentMethod({ qrToken, ...pay });
    await publish([
      { topic: topics.restaurant(res.restaurantId), type: "payment_method", tableName: res.tableName },
      { topic: topics.table(res.tableId), type: "payment_method" },
    ]);
    return undefined;
  });
}
