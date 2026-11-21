import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prismaClients?: Map<typeof PrismaClient, PrismaClient> };

function createClient() {
  // DATABASE_URL = chuỗi POOLED của Neon. Neon có thể "ngủ" khi rảnh, lần kết nối đầu
  // mất vài giây để đánh thức nên cho timeout rộng hơn mặc định.
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL!, connectionTimeoutMillis: 15_000 });
  return new PrismaClient({ adapter });
}

// Dev: giữ client qua các lần hot-reload, lưu theo class PrismaClient. Chạy `prisma generate`
// (thêm bảng mới) sinh ra class mới → client mới có đủ model, không dùng nhầm client cũ thiếu bảng.
const clients = (globalForPrisma.prismaClients ??= new Map());
export const db: PrismaClient = clients.get(PrismaClient) ?? createClient();
if (process.env.NODE_ENV !== "production") clients.set(PrismaClient, db);
