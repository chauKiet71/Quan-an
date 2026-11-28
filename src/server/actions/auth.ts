"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, deleteSession } from "@/lib/session";
import { secureToken } from "@/lib/codes";
import { slugify } from "@/lib/utils";
import { notifyNewUser } from "@/lib/telegram";

export type FormState = { error?: string; fieldErrors?: Record<string, string> } | undefined;

function fieldErrors(err: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

const email = z.string().trim().toLowerCase().email("Email không hợp lệ");
const password = z.string().min(8, "Mật khẩu tối thiểu 8 ký tự").max(72);
const name = z.string().trim().min(2, "Tên quá ngắn").max(60);
const phone = z
  .string()
  .trim()
  .min(1, "Nhập số điện thoại")
  .regex(/^(0|\+84)\d{9,10}$/, "Số điện thoại không hợp lệ");

/** Chỉ cho redirect nội bộ, tránh open-redirect. */
function safeNext(next: unknown) {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = z.object({ email, password: z.string().min(1, "Nhập mật khẩu") }).safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  const ok = user && (await bcrypt.compare(parsed.data.password, user.passwordHash));
  if (!user || !ok) return { error: "Email hoặc mật khẩu chưa đúng" };
  if (user.status !== "ACTIVE") return { error: "Tài khoản đã bị khóa. Liên hệ quản trị viên." };

  await createSession({ userId: user.id, role: user.role });
  const next = safeNext(formData.get("next"));
  if (user.role === "ADMIN") redirect("/admin");
  if (user.role === "OWNER") redirect("/owner");
  redirect(next ?? "/me");
}

export async function registerOwner(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({
      name,
      email,
      password,
      phone,
      restaurantName: z.string().trim().min(2, "Tên quán quá ngắn").max(80),
      address: z.string().trim().min(1, "Nhập địa chỉ quán").min(5, "Địa chỉ quá ngắn").max(200),
    })
    .safeParse({
      name: formData.get("name") ?? "",
      email: formData.get("email") ?? "",
      password: formData.get("password") ?? "",
      phone: formData.get("phone") ?? "",
      restaurantName: formData.get("restaurantName") ?? "",
      address: formData.get("address") ?? "",
    });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (await db.user.findUnique({ where: { email: d.email } })) {
    return { fieldErrors: { email: "Email này đã được đăng ký" } };
  }

  let slug = slugify(d.restaurantName) || "quan";
  if (await db.restaurant.findUnique({ where: { slug } })) slug = `${slug}-${secureToken(3).toLowerCase()}`;

  const user = await db.user.create({
    data: {
      name: d.name,
      email: d.email,
      phone: d.phone,
      passwordHash: await bcrypt.hash(d.password, 10),
      role: "OWNER",
      restaurants: {
        create: { name: d.restaurantName, slug, address: d.address, phone: d.phone },
      },
    },
    include: { restaurants: { select: { name: true, status: true }, take: 1 } },
  });

  // Báo admin qua Telegram sau khi trả response (fire-and-forget): lỗi/thiếu env không ảnh hưởng đăng ký.
  const restaurant = user.restaurants[0];
  after(() =>
    notifyNewUser({
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      restaurantName: restaurant?.name,
      restaurantStatus: restaurant?.status,
      createdAt: user.createdAt,
    }),
  );

  await createSession({ userId: user.id, role: user.role });
  redirect("/owner");
}

export async function registerCustomer(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ name, email, password })
    .safeParse({
      name: formData.get("name") ?? "",
      email: formData.get("email") ?? "",
      password: formData.get("password") ?? "",
    });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (await db.user.findUnique({ where: { email: d.email } })) {
    return { fieldErrors: { email: "Email này đã được đăng ký" } };
  }

  const user = await db.user.create({
    data: { name: d.name, email: d.email, passwordHash: await bcrypt.hash(d.password, 10), role: "CUSTOMER" },
  });

  // Báo admin qua Telegram sau khi trả response (fire-and-forget): lỗi/thiếu env không ảnh hưởng đăng ký.
  after(() => notifyNewUser({ name: user.name, email: user.email, role: user.role, createdAt: user.createdAt }));

  await createSession({ userId: user.id, role: user.role });
  redirect(safeNext(formData.get("next")) ?? "/me");
}

export async function logout() {
  await deleteSession();
  redirect("/");
}
