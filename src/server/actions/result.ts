import "server-only";
import { refresh } from "next/cache";
import { AuthError } from "@/lib/auth";
import { BillError } from "@/server/bill-service";

export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

export class UserFacingError extends Error {}

/**
 * Bọc server action: lỗi nghiệp vụ trả về cho UI, lỗi lạ thì log và trả thông báo chung.
 * Luôn gọi refresh() → dữ liệu mới đi kèm luôn trong response của action (1 round trip),
 * không phải đợi tín hiệu realtime quay về mới cập nhật màn hình của chính người bấm.
 * Lỗi cũng refresh để UI lạc quan (optimistic) quay về đúng trạng thái thật.
 */
export async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    refresh();
    return { ok: true, data };
  } catch (e) {
    refresh();
    if (e instanceof BillError || e instanceof AuthError || e instanceof UserFacingError) {
      return { ok: false, error: e.message };
    }
    console.error("[action]", e);
    return { ok: false, error: "Có lỗi xảy ra, thử lại nhé" };
  }
}
