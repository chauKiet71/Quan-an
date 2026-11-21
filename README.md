# QuétLàOrder — gọi món tại bàn bằng QR

Website đặt món cho quán ăn / quán nước, giao diện kiểu Gen Z (neo-brutalism nhẹ). Ba vai trò:

| Vai trò | Làm gì |
|---|---|
| **Khách** (không cần đăng nhập) | Quét QR trên bàn → xem menu → **Thêm món** (nhiều đợt, cộng dồn vào hóa đơn của bàn) → xem trạng thái từng món, xóa món còn *Chờ xác nhận* → **Tính tiền** (tiền mặt hoặc VietQR) |
| **Chủ quán** | Màn hình bếp realtime + chuông, chuyển món *Chờ xác nhận → Đang làm → Đã xong*, sơ đồ bàn, xác nhận thu tiền / mở lại hóa đơn, quản lý menu + tùy chọn, in QR bàn, cài đặt tài khoản ngân hàng, doanh thu 14 ngày |
| **Admin** | Duyệt / khóa quán, khóa tài khoản, thống kê toàn hệ thống |

## Chạy trên máy

Cần Node 20+ và một database **Neon Postgres** (hoặc Postgres local qua Docker — xem `.env.example`).

```bash
cp .env.example .env          # điền DATABASE_URL (pooled) + DIRECT_URL (direct) của Neon, đặt SESSION_SECRET
npm install
npx prisma db seed            # (tuỳ chọn) dữ liệu mẫu — tự bỏ qua nếu database đã có dữ liệu
npm run dev                   # http://localhost:3000
```

**Tự động tạo bảng/cột:** `npm run dev`, `npm run build`, `npm start` đều tự chạy `prisma migrate deploy` trước — database trống sẽ được tạo đủ bảng, database cũ sẽ được thêm các bảng/cột còn thiếu theo các migration trong `prisma/migrations/`. Khi sửa `prisma/schema.prisma` (thêm cột, bảng…), chạy `npm run db:migrate -- --name ten_thay_doi` để sinh migration mới; lần chạy app tiếp theo sẽ tự áp dụng lên Neon.

> Nên tạo migration trên một **branch Neon riêng cho dev** (Neon Console → Branches), không chạy `migrate dev` thẳng vào branch production vì lệnh này có thể đề nghị reset database khi phát hiện lệch schema.

Tài khoản mẫu (chỉ dùng khi dev) được liệt kê ở đầu file [`prisma/seed.ts`](prisma/seed.ts). Bàn mẫu: <http://localhost:3000/t/dev-ban-1> … `dev-ban-6`.

## Kiểm thử

```bash
npm test          # unit + integration (tự tạo database quanan_test, không đụng dữ liệu dev)
npm run test:unit # chỉ unit test thuần, không cần database
npm run lint
npm run typecheck
```

Test tích hợp chạy trên Postgres thật và kiểm tra các quy tắc quan trọng: Thêm món nhiều lần → 1 hóa đơn; nhiều người cùng bàn bấm đồng thời → chỉ 1 hóa đơn; khách xóa và quán bấm *Đang làm* cùng lúc → chỉ 1 bên thắng; sau *Tính tiền* không thêm/xóa được; quán A không đụng được dữ liệu quán B.

## Máy in hóa đơn

In qua hộp thoại trình duyệt (mặc định), WebUSB, Web Serial, Web Bluetooth, agent LAN (`tools/print-agent`) hoặc RawBT trên Android — chọn ở **Cài đặt → Máy in**. Nghiên cứu các loại máy và hướng dẫn kết nối: [docs/printers.md](docs/printers.md).

## Kiến trúc

- **Next.js 16** (App Router, Server Actions) + **TypeScript** + **Tailwind CSS v4**
- **PostgreSQL + Prisma 7** (driver adapter `@prisma/adapter-pg`)
- **Realtime**: Server-Sent Events + Postgres `LISTEN/NOTIFY` (`src/lib/realtime.ts`) — chạy được nhiều instance; client có polling dự phòng 15s
- **Đăng nhập**: JWT trong cookie httpOnly (`jose`), mật khẩu `bcrypt`; `src/proxy.ts` chặn sớm, quyền thật kiểm tra trong từng page/action
- **VietQR**: tự sinh payload EMVCo/NAPAS (`src/lib/vietqr.ts`), không gọi API ngoài

| Thư mục | Nội dung |
|---|---|
| `src/server/bill-service.ts` | Nghiệp vụ hóa đơn — mọi thay đổi khóa dòng `Bill` (`SELECT … FOR UPDATE`) nên thao tác của khách và quán luôn tuần tự |
| `src/lib/item-status.ts` | Quy tắc chuyển trạng thái món |
| `src/lib/pricing.ts` | Tính giá ở server (không tin giá từ client) |
| `src/server/actions/` | Server actions cho khách, chủ quán, admin, đăng nhập |
| `src/app/t/[qrToken]/` | Trang khách: menu + hóa đơn |
| `src/app/owner/`, `src/app/admin/` | Trang quản lý |
| `prisma/migrations/` | Có partial unique index: mỗi bàn tối đa 1 hóa đơn đang mở |

## Triển khai

- Đặt `DATABASE_URL`, `SESSION_SECRET`, `APP_URL` (dùng để in QR bàn) trên server.
- `npx prisma migrate deploy` rồi `npm run build && npm start`.
- Ảnh món lưu ở thư mục `uploads/` — khi chạy nhiều instance hãy chuyển `src/lib/storage.ts` sang S3/R2. Giới hạn tần suất gọi món (`src/lib/rate-limit.ts`) đang ở bộ nhớ, nhiều instance nên dùng Redis.
- Reverse proxy (nginx) cần tắt buffering cho `/api/sse/*` để realtime hoạt động.
