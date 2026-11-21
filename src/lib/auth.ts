import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { SESSION_COOKIE, decryptSession } from "@/lib/session";
import type { Role } from "@/generated/prisma/enums";

export class AuthError extends Error {}

/** Người dùng hiện tại (đã kiểm tra trong DB: còn tồn tại, không bị khóa). */
export const getCurrentUser = cache(async () => {
  const store = await cookies();
  const session = await decryptSession(store.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  // Lấy luôn quán đầu tiên của user trong cùng 1 truy vấn → trang chủ quán đỡ 1 round trip tới DB.
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      restaurants: { orderBy: { createdAt: "asc" }, take: 1 },
    },
  });
  if (!user || user.status !== "ACTIVE") return null;
  return user;
});

/** Dùng trong page/layout: chưa đăng nhập hoặc sai role thì chuyển hướng. */
export async function requireRolePage(...roles: Role[]) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!roles.includes(user.role)) redirect("/");
  return user;
}

/** Dùng trong server action / route handler: ném lỗi thay vì redirect. */
export async function requireRole(...roles: Role[]) {
  const user = await getCurrentUser();
  if (!user) throw new AuthError("Bạn cần đăng nhập");
  if (!roles.includes(user.role)) throw new AuthError("Bạn không có quyền thực hiện thao tác này");
  return user;
}

/** Quán của chủ quán đang đăng nhập (mỗi chủ quán 1 quán ở phiên bản này). */
export const getOwnerRestaurant = cache(async (ownerId: string) => {
  const me = await getCurrentUser();
  if (me?.id === ownerId) return me.restaurants[0] ?? null;
  return db.restaurant.findFirst({ where: { ownerId }, orderBy: { createdAt: "asc" } });
});

/** Chủ quán + quán của họ, dùng cho mọi thao tác quản lý. Mọi truy vấn phải lọc theo restaurant.id này. */
export async function requireOwner() {
  const user = await requireRole("OWNER");
  const restaurant = await getOwnerRestaurant(user.id);
  if (!restaurant) throw new AuthError("Bạn chưa có quán");
  return { user, restaurant };
}

export async function requireActiveOwner() {
  const ctx = await requireOwner();
  if (ctx.restaurant.status !== "ACTIVE") throw new AuthError("Quán chưa được duyệt hoặc đang bị khóa");
  return ctx;
}
