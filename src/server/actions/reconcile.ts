"use server";

import { z } from "zod";
import { requireOwner } from "@/lib/auth";
import { isDayKey, vnDayKey } from "@/lib/reconcile";
import { saveClosing } from "@/server/reconcile-service";
import { run, UserFacingError } from "@/server/actions/result";

const money = z.number().int().min(0).max(10_000_000_000);

const schema = z.object({
  day: z.string().refine(isDayKey, "Ngày không hợp lệ"),
  openingFloat: money,
  cashExpenses: money,
  countedCash: money,
  bankReceived: money,
  nextFloat: money,
  note: z.string().trim().max(500).nullable(),
});

export type ClosingInput = z.infer<typeof schema>;

export async function saveClosingAction(input: ClosingInput) {
  return run(async () => {
    const parsed = schema.safeParse(input);
    if (!parsed.success) throw new UserFacingError(parsed.error.issues[0]?.message ?? "Số liệu không hợp lệ");
    if (parsed.data.day > vnDayKey()) throw new UserFacingError("Không chốt được ngày trong tương lai");
    if (parsed.data.nextFloat > parsed.data.countedCash) {
      throw new UserFacingError("Tiền lẻ để lại không thể lớn hơn tiền mặt đếm được");
    }
    const { restaurant } = await requireOwner();
    const { result } = await saveClosing({ restaurantId: restaurant.id, ...parsed.data, note: parsed.data.note || null });
    return { cashDiff: result.cashDiff, transferDiff: result.transferDiff };
  });
}
