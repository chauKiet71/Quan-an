import "server-only";

/**
 * Gửi tin nhắn Telegram cho quản trị viên qua Bot API (vd. báo có người đăng ký mới).
 * Cần TELEGRAM_BOT_TOKEN (lấy từ @BotFather) và TELEGRAM_CHAT_ID.
 * Thiếu biến môi trường → bỏ qua êm. Mọi lỗi đều bị nuốt và chỉ ghi log ngắn,
 * không bao giờ ném ra ngoài, không bao giờ ghi token ra log.
 */

const TIMEOUT_MS = 5000;

let warnedMissing = false;

/** Escape ký tự đặc biệt cho parse_mode HTML của Telegram. */
export function escapeTelegramHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Gửi tin nhắn (HTML). Trả về true nếu Telegram nhận, false nếu bỏ qua/lỗi. */
export async function sendTelegramMessage(text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    if (!warnedMissing) {
      warnedMissing = true;
      console.warn("[telegram] Thiếu TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID — bỏ qua thông báo Telegram");
    }
    return false;
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) {
      // Chỉ log mã lỗi + mô tả của Telegram; URL chứa token nên tuyệt đối không log.
      const body = (await res.json().catch(() => null)) as { description?: string } | null;
      console.error("[telegram] gửi lỗi", res.status, body?.description ?? "");
      return false;
    }
    return true;
  } catch (e) {
    // Lỗi fetch có thể kèm URL (chứa token) → chỉ log tên lỗi.
    console.error("[telegram] gửi lỗi", e instanceof Error ? e.name : "unknown");
    return false;
  }
}

export type NewUserInfo = {
  name: string;
  email: string;
  role: string;
  phone?: string | null;
  restaurantName?: string | null;
  restaurantStatus?: string | null;
  createdAt?: Date;
};

const ROLE_LABEL: Record<string, string> = { ADMIN: "Quản trị viên", OWNER: "Chủ quán", CUSTOMER: "Khách hàng" };
const STATUS_LABEL: Record<string, string> = { PENDING: "đang chờ duyệt", ACTIVE: "đang hoạt động", SUSPENDED: "đã tạm khóa" };

/** Báo có người dùng mới đăng ký. Không bao giờ ném lỗi. */
export async function notifyNewUser(u: NewUserInfo): Promise<void> {
  try {
    const time = (u.createdAt ?? new Date()).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
    const lines = [
      "🆕 <b>Người dùng mới đăng ký</b>",
      `👤 Tên: ${escapeTelegramHtml(u.name)}`,
      `📧 Email: ${escapeTelegramHtml(u.email)}`,
      `🔑 Vai trò: ${ROLE_LABEL[u.role] ?? escapeTelegramHtml(u.role)}`,
    ];
    if (u.phone) lines.push(`📞 SĐT: ${escapeTelegramHtml(u.phone)}`);
    if (u.restaurantName) {
      const status = u.restaurantStatus ? ` (${STATUS_LABEL[u.restaurantStatus] ?? u.restaurantStatus})` : "";
      lines.push(`🏪 Quán: ${escapeTelegramHtml(u.restaurantName)}${status}`);
    }
    lines.push(`🕒 Thời gian: ${time}`);
    if (u.restaurantStatus === "PENDING") lines.push("", "👉 Vào trang /admin để duyệt quán.");
    await sendTelegramMessage(lines.join("\n"));
  } catch (e) {
    console.error("[telegram] notifyNewUser", e instanceof Error ? e.name : "unknown");
  }
}
