import type { MetadataRoute } from "next";

/**
 * Web App Manifest — cho phép "Thêm vào màn hình chính".
 * Trên iPhone, Web Push CHỈ chạy khi web được mở từ biểu tượng ngoài màn hình chính.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Quét Là Order — Quản lý quán",
    short_name: "Quán của tôi",
    description: "Nhận đơn, bếp và tính tiền cho quán.",
    start_url: "/owner",
    scope: "/",
    display: "standalone",
    background_color: "#f4f3ef",
    theme_color: "#04342c",
    lang: "vi",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
