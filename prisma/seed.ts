/**
 * Dữ liệu mẫu cho môi trường dev:  npx prisma db seed
 *
 * Tài khoản mẫu (CHỈ dùng khi dev, mật khẩu chung: "matkhau123"):
 *   admin@quanan.test     — ADMIN
 *   chuquan@quanan.test   — OWNER của quán "Chill Corner" (đã duyệt)
 *   choduyet@quanan.test  — OWNER của quán "Bún Chả Cô Ba" (đang chờ duyệt)
 *   khach@quanan.test     — CUSTOMER
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { directDatabaseUrl } from "../src/lib/db-url";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: directDatabaseUrl()!, connectionTimeoutMillis: 15_000 }),
});
const DEV_PASSWORD = "matkhau123";

type G = { name: string; minSelect: number; maxSelect: number; options: [string, number][] };

const sugar: G = { name: "Đường", minSelect: 1, maxSelect: 1, options: [["100%", 0], ["70%", 0], ["50%", 0], ["Không đường", 0]] };
const ice: G = { name: "Đá", minSelect: 1, maxSelect: 1, options: [["Bình thường", 0], ["Ít đá", 0], ["Không đá", 0]] };
const size: G = { name: "Size", minSelect: 1, maxSelect: 1, options: [["M", 0], ["L", 6000]] };
const topping: G = {
  name: "Topping",
  minSelect: 0,
  maxSelect: 3,
  options: [["Trân châu đen", 5000], ["Trân châu trắng", 5000], ["Thạch phô mai", 7000], ["Pudding trứng", 6000], ["Kem cheese", 8000]],
};
const spicy: G = { name: "Độ cay", minSelect: 1, maxSelect: 1, options: [["Không cay", 0], ["Cay vừa", 0], ["Cay xé lưỡi", 0]] };

const MENU: { category: string; items: { name: string; description?: string; price: number; groups?: G[]; available?: boolean }[] }[] = [
  {
    category: "Trà sữa",
    items: [
      { name: "Trà sữa trân châu đường đen", description: "Best seller, ngọt dịu, trân châu dẻo", price: 35000, groups: [size, sugar, ice, topping] },
      { name: "Trà sữa ô long nướng", description: "Thơm mùi khói, hậu vị ngọt", price: 39000, groups: [size, sugar, ice, topping] },
      { name: "Matcha latte kem cheese", description: "Matcha Nhật + lớp kem mặn", price: 45000, groups: [size, sugar, ice] },
      { name: "Trà sữa khoai môn", price: 37000, groups: [size, sugar, ice, topping], available: false },
    ],
  },
  {
    category: "Cà phê",
    items: [
      { name: "Bạc xỉu", description: "Sữa nhiều, cà phê ít", price: 29000, groups: [size, ice] },
      { name: "Cà phê muối", description: "Kem muối béo mặn kiểu Huế", price: 35000, groups: [size, sugar] },
      { name: "Americano", price: 32000, groups: [size, ice] },
    ],
  },
  {
    category: "Trà trái cây",
    items: [
      { name: "Trà đào cam sả", description: "Đào miếng giòn, thơm sả", price: 39000, groups: [size, sugar, ice] },
      { name: "Trà vải hoa hồng", price: 39000, groups: [size, sugar, ice] },
      { name: "Trà chanh giã tay", description: "Chua chua ngọt ngọt, quốc dân", price: 25000, groups: [sugar, ice] },
    ],
  },
  {
    category: "Ăn vặt",
    items: [
      { name: "Khoai tây lắc phô mai", price: 35000 },
      { name: "Bánh tráng trộn", description: "Xoài, khô bò, trứng cút", price: 30000, groups: [spicy] },
      { name: "Gà rán sốt cay Hàn", description: "6 miếng", price: 59000 },
    ],
  },
];

async function main() {
  // Seed XÓA SẠCH dữ liệu rồi tạo lại → chặn khi database đã có dữ liệu (vd Neon đang dùng thật),
  // trừ khi chủ động đặt SEED_RESET=1.
  const existing = await db.user.count();
  if (existing > 0 && process.env.SEED_RESET !== "1") {
    console.log(`Database đã có ${existing} tài khoản — bỏ qua seed để không xóa dữ liệu.`);
    console.log('Muốn xóa sạch và tạo lại dữ liệu mẫu: chạy với SEED_RESET=1 (vd: SEED_RESET=1 npx prisma db seed).');
    return;
  }

  const passwordHash = await bcrypt.hash(DEV_PASSWORD, 10);

  await db.orderItem.deleteMany();
  await db.orderRound.deleteMany();
  await db.bill.deleteMany();
  await db.option.deleteMany();
  await db.optionGroup.deleteMany();
  await db.menuItem.deleteMany();
  await db.category.deleteMany();
  await db.table.deleteMany();
  await db.restaurant.deleteMany();
  await db.user.deleteMany();

  await db.user.create({ data: { name: "Quản trị viên", email: "admin@quanan.test", passwordHash, role: "ADMIN" } });
  await db.user.create({ data: { name: "Minh Anh", email: "khach@quanan.test", passwordHash, role: "CUSTOMER" } });
  const owner = await db.user.create({
    data: { name: "Gia Huy", email: "chuquan@quanan.test", phone: "0900000001", passwordHash, role: "OWNER" },
  });
  const pendingOwner = await db.user.create({
    data: { name: "Cô Ba", email: "choduyet@quanan.test", passwordHash, role: "OWNER" },
  });

  const restaurant = await db.restaurant.create({
    data: {
      ownerId: owner.id,
      name: "Chill Corner",
      slug: "chill-corner",
      address: "12 Nguyễn Huệ, Q.1, TP.HCM",
      phone: "0900000001",
      status: "ACTIVE",
      // Tài khoản ngân hàng giả lập cho dev — không phải tài khoản thật.
      bankBin: "970436",
      bankAccountNo: "0123456789",
      bankAccountName: "NGUYEN GIA HUY",
    },
  });
  await db.restaurant.create({
    data: { ownerId: pendingOwner.id, name: "Bún Chả Cô Ba", slug: "bun-cha-co-ba", address: "45 Hàng Mành, Hà Nội" },
  });

  for (const [ci, cat] of MENU.entries()) {
    const category = await db.category.create({
      data: { restaurantId: restaurant.id, name: cat.category, sortOrder: ci },
    });
    for (const [ii, item] of cat.items.entries()) {
      await db.menuItem.create({
        data: {
          restaurantId: restaurant.id,
          categoryId: category.id,
          name: item.name,
          description: item.description,
          price: item.price,
          available: item.available ?? true,
          sortOrder: ii,
          optionGroups: {
            create: (item.groups ?? []).map((g, gi) => ({
              name: g.name,
              minSelect: g.minSelect,
              maxSelect: g.maxSelect,
              sortOrder: gi,
              options: {
                create: g.options.map(([name, priceDelta], oi) => ({ name, priceDelta, sortOrder: oi })),
              },
            })),
          },
        },
      });
    }
  }

  for (let i = 1; i <= 6; i++) {
    await db.table.create({
      data: { restaurantId: restaurant.id, name: `Bàn ${i}`, qrToken: `dev-ban-${i}`, sortOrder: i },
    });
  }

  console.log("✔ Seed xong. Mở thử menu bàn 1: http://localhost:3000/t/dev-ban-1");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
