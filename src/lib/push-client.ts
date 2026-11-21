/**
 * Phía trình duyệt của Web Push: đăng ký service worker, xin quyền, tạo/hủy subscription.
 * Chỉ dùng trong component "use client".
 */

export type PushSupport =
  | "ok"
  /** iPhone/iPad chưa mở từ màn hình chính → Apple không cho push. */
  | "ios-install"
  | "unsupported";

export function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function isStandalone() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const has = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (isIOS() && !isStandalone()) return "ios-install";
  return has ? "ok" : "unsupported";
}

function keyToBytes(base64url: string) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function getRegistration() {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  return navigator.serviceWorker.ready;
}

export async function currentSubscription() {
  if (pushSupport() !== "ok") return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

function sameKey(sub: PushSubscription, vapidKey: string) {
  const k = sub.options.applicationServerKey;
  if (!k) return true;
  const a = new Uint8Array(k);
  const b = keyToBytes(vapidKey);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** Xin quyền + đăng ký push. Ném lỗi có thông điệp tiếng Việt nếu không được. */
export async function subscribe(vapidKey: string) {
  if (!vapidKey) throw new Error("Máy chủ chưa cấu hình khóa VAPID");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") {
    throw new Error(perm === "denied" ? "Bạn đã chặn thông báo cho trang này" : "Bạn chưa cho phép thông báo");
  }
  const reg = await getRegistration();
  let sub = await reg.pushManager.getSubscription();
  // Máy chủ đổi khóa VAPID → subscription cũ không dùng được nữa.
  if (sub && !sameKey(sub, vapidKey)) {
    await sub.unsubscribe();
    sub = null;
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(vapidKey) });
  return sub;
}
