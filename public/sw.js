/*
 * Service worker của Quét Là Order — chỉ lo Web Push cho chủ quán.
 * Chạy nền kể cả khi tắt màn hình / đóng trình duyệt: nhận push → hiện thông báo
 * → bấm vào thì mở (hoặc focus) đúng trang Bếp / hóa đơn.
 */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Quét Là Order", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "Quét Là Order";
  const options = {
    body: data.body || "",
    tag: data.tag || undefined,
    // Cùng tag (vd. cùng bàn) thì thay thông báo cũ nhưng vẫn kêu/rung lại.
    renotify: Boolean(data.tag),
    // Giữ thông báo trên màn hình tới khi chủ quán bấm (Chrome desktop/Android).
    requireInteraction: Boolean(data.urgent),
    vibrate: data.urgent ? [300, 120, 300, 120, 300] : [200, 100, 200],
    icon: "/pwa-icon/192",
    badge: "/pwa-icon/96",
    timestamp: Date.now(),
    data: { url: data.url || "/owner" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/owner", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      // Có sẵn cửa sổ của quán → chuyển nó tới trang cần mở thay vì mở thêm tab.
      const owner = wins.find((w) => new URL(w.url).pathname.startsWith("/owner")) || wins[0];
      if (owner) {
        await owner.focus();
        if ("navigate" in owner) return owner.navigate(url);
        return;
      }
      return self.clients.openWindow(url);
    })(),
  );
});
