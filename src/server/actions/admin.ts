"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { run, UserFacingError } from "@/server/actions/result";

export async function setRestaurantStatusAction(restaurantId: string, status: "ACTIVE" | "SUSPENDED") {
  return run(async () => {
    await requireRole("ADMIN");
    if (status !== "ACTIVE" && status !== "SUSPENDED") throw new UserFacingError("Trạng thái không hợp lệ");
    const r = await db.restaurant.updateMany({ where: { id: restaurantId }, data: { status } });
    if (r.count === 0) throw new UserFacingError("Không tìm thấy quán");
    revalidatePath("/admin");
    return undefined;
  });
}

export async function toggleUserLockAction(userId: string) {
  return run(async () => {
    const admin = await requireRole("ADMIN");
    if (admin.id === userId) throw new UserFacingError("Không thể tự khóa tài khoản của mình");
    const user = await db.user.findUnique({ where: { id: userId } });
    if (!user) throw new UserFacingError("Không tìm thấy tài khoản");
    await db.user.update({ where: { id: userId }, data: { status: user.status === "ACTIVE" ? "LOCKED" : "ACTIVE" } });
    revalidatePath("/admin");
    return undefined;
  });
}
