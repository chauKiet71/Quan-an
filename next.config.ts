import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "5mb" },
    // Giữ trang động trong cache phía trình duyệt 30s → qua lại menu ⇄ hóa đơn hiện ngay.
    // Không sợ dữ liệu cũ: mỗi sự kiện SSE gọi router.refresh(), xóa sạch cache này.
    staleTimes: { dynamic: 30 },
  },
};

export default nextConfig;
