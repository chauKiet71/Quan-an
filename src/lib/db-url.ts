/**
 * Chuỗi kết nối DIRECT (không qua pooler) — cần cho migration và cho realtime LISTEN.
 *
 * Neon có 2 host cho cùng một database:
 *   pooled: ep-xxx-pooler.REGION.aws.neon.tech  (PgBouncer, transaction mode)
 *   direct: ep-xxx.REGION.aws.neon.tech
 * Qua pooler, LISTEN "thành công" nhưng không bao giờ nhận được thông báo → realtime chết im lặng.
 * Nếu không có DIRECT_URL, tự suy ra bằng cách bỏ "-pooler" khỏi host của DATABASE_URL.
 */
export function directDatabaseUrl() {
  if (process.env.DIRECT_URL) return process.env.DIRECT_URL;
  const url = process.env.DATABASE_URL;
  if (!url) return url;
  try {
    const u = new URL(url);
    if (u.hostname.includes("-pooler.")) {
      u.hostname = u.hostname.replace("-pooler.", ".");
      return u.toString();
    }
  } catch {
    /* chuỗi không parse được → dùng nguyên văn */
  }
  return url;
}
