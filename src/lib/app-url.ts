/**
 * URL công khai của site — dùng để in link/QR bàn.
 *
 * Thứ tự ưu tiên:
 *   1. APP_URL nếu được cấu hình — TRỪ khi đang chạy production mà APP_URL vẫn trỏ localhost
 *      (hay gặp khi copy nguyên .env.example lên Railway) → QR in ra sẽ không quét được.
 *   2. Domain lấy từ request (x-forwarded-host/host do proxy Railway gắn vào).
 */
type HeaderGetter = { get(name: string): string | null };

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?$/i;

function isLocalUrl(url: string) {
  try {
    return LOCAL_HOST.test(new URL(url).host);
  } catch {
    return false;
  }
}

/** Header proxy có thể chứa nhiều giá trị "a, b" — lấy giá trị đầu (gần client nhất). */
function firstValue(v: string | null) {
  return v?.split(",")[0]?.trim() || null;
}

export function publicBaseUrl(
  h: HeaderGetter,
  env: { APP_URL?: string; NODE_ENV?: string } = process.env,
): string {
  const isProd = env.NODE_ENV === "production";
  const configured = env.APP_URL?.trim();
  if (configured && !(isProd && isLocalUrl(configured))) return configured.replace(/\/+$/, "");

  const host = firstValue(h.get("x-forwarded-host")) ?? firstValue(h.get("host")) ?? "localhost:3000";
  const proto = firstValue(h.get("x-forwarded-proto")) ?? (isProd && !LOCAL_HOST.test(host) ? "https" : "http");
  return `${proto}://${host}`;
}
