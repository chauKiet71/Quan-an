"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { BellRing, BellOff, Share, SquarePlus, Smartphone } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { currentSubscription, getRegistration, isIOS, pushSupport, subscribe, type PushSupport } from "@/lib/push-client";
import { removePushSubscriptionAction, savePushSubscriptionAction, sendTestPushAction } from "@/server/actions/push";
import { cn } from "@/lib/utils";

type State = PushSupport | "loading" | "denied" | "off" | "on";

/** Thẻ "Thông báo khi tắt màn hình" trong Cài đặt. */
export function PushSettings({ vapidKey }: { vapidKey: string }) {
  const toast = useToast();
  const [state, setState] = useState<State>("loading");
  const [pending, start] = useTransition();

  const refresh = useCallback(async () => {
    const s = pushSupport();
    if (s !== "ok") return setState(s);
    if (Notification.permission === "denied") return setState("denied");
    setState((await currentSubscription()) ? "on" : "off");
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- trạng thái quyền chỉ đọc được ở client
    void refresh();
  }, [refresh]);

  const enable = () =>
    start(async () => {
      try {
        const sub = await subscribe(vapidKey);
        const res = await savePushSubscriptionAction(sub.toJSON(), navigator.userAgent);
        if (!res.ok) throw new Error(res.error);
        toast("success", "Đã bật thông báo cho thiết bị này");
        const test = await sendTestPushAction(sub.endpoint);
        if (!test.ok) toast("error", test.error);
      } catch (e) {
        toast("error", e instanceof Error ? e.message : "Không bật được thông báo");
      }
      await refresh();
    });

  const disable = () =>
    start(async () => {
      const sub = await currentSubscription();
      if (sub) {
        await removePushSubscriptionAction(sub.endpoint);
        await sub.unsubscribe();
      }
      toast("success", "Đã tắt thông báo trên thiết bị này");
      await refresh();
    });

  const test = () =>
    start(async () => {
      const sub = await currentSubscription();
      if (!sub) return void (await refresh());
      // Lưu lại phòng khi máy chủ đã xóa (vd. đổi database).
      await savePushSubscriptionAction(sub.toJSON(), navigator.userAgent);
      const res = await sendTestPushAction(sub.endpoint);
      toast(res.ok ? "success" : "error", res.ok ? "Đã gửi — khóa màn hình thử xem thông báo có hiện không" : res.error);
    });

  return (
    <section className="rounded-[22px] bg-paper p-5 ring-1 ring-ink/5" aria-labelledby="push-title">
      <div className="mb-3 flex items-start gap-3">
        <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", state === "on" ? "bg-forest text-white" : "bg-coral-soft text-coral-dark")}>
          {state === "on" ? <BellRing className="size-5" /> : <BellOff className="size-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id="push-title" className="text-lg font-bold">
            Thông báo khi tắt màn hình
          </h3>
          <p className="text-sm text-ink-soft">Báo món mới và bàn đòi tính tiền lên điện thoại kể cả khi khóa máy hay đã đóng trình duyệt.</p>
        </div>
        {state === "on" && <span className="rounded-full bg-forest-soft px-2.5 py-0.5 text-xs font-semibold text-forest-2">Đang bật</span>}
      </div>

      {state === "loading" && <div className="h-10 animate-pulse rounded-xl bg-canvas" />}

      {state === "off" && (
        <button onClick={enable} disabled={pending} className="press h-11 rounded-xl bg-coral px-5 font-semibold text-white hover:bg-coral-dark disabled:opacity-60">
          Bật thông báo cho thiết bị này
        </button>
      )}

      {state === "on" && (
        <div className="flex flex-wrap gap-2">
          <button onClick={test} disabled={pending} className="press h-10 rounded-xl bg-forest px-4 text-sm font-semibold text-white disabled:opacity-60">
            Gửi thông báo thử
          </button>
          <button onClick={disable} disabled={pending} className="press h-10 rounded-xl bg-canvas px-4 text-sm font-semibold text-ink-soft disabled:opacity-60">
            Tắt trên thiết bị này
          </button>
        </div>
      )}

      {state === "denied" && (
        <p className="rounded-xl bg-[#fcebeb] px-4 py-3 text-sm text-[#791f1f]">
          Trình duyệt đang <b>chặn</b> thông báo của trang này. Bấm biểu tượng ổ khóa cạnh thanh địa chỉ → Quyền → Thông báo → <b>Cho phép</b>, rồi tải lại
          trang.
        </p>
      )}

      {state === "ios-install" && (
        <div className="rounded-xl bg-[#e6f1fb] px-4 py-3 text-sm text-[#0c447c]">
          <p className="mb-2 font-semibold">iPhone cần thêm web ra màn hình chính trước (iOS 16.4 trở lên):</p>
          <ol className="space-y-1.5">
            <li className="flex items-center gap-2">
              <Share className="size-4 shrink-0" /> 1. Mở trang này bằng <b>Safari</b>, bấm nút Chia sẻ.
            </li>
            <li className="flex items-center gap-2">
              <SquarePlus className="size-4 shrink-0" /> 2. Chọn <b>Thêm vào MH chính</b>.
            </li>
            <li className="flex items-center gap-2">
              <Smartphone className="size-4 shrink-0" /> 3. Mở app “Quán của tôi” vừa thêm → vào Cài đặt → bật thông báo.
            </li>
          </ol>
        </div>
      )}

      {state === "unsupported" && (
        <p className="rounded-xl bg-canvas px-4 py-3 text-sm text-ink-soft">
          Trình duyệt này chưa hỗ trợ thông báo đẩy. {isIOS() ? "Cập nhật iOS lên 16.4 trở lên." : "Dùng Chrome, Edge hoặc Firefox bản mới."}
        </p>
      )}

      <p className="mt-3 text-xs text-ink-soft">
        Mỗi điện thoại / máy tính cần bật riêng. Thông báo dùng tiếng chuông hệ thống — nếu máy đang để im lặng hoặc “Không làm phiền” thì sẽ không kêu.
      </p>
    </section>
  );
}

/**
 * Chạy ngầm trong khu chủ quán: đăng ký lại service worker và báo lại subscription
 * cho máy chủ (phòng khi trình duyệt đổi endpoint hoặc máy chủ đã xóa).
 */
export function PushAutoSync() {
  useEffect(() => {
    if (pushSupport() !== "ok" || Notification.permission !== "granted") return;
    void (async () => {
      try {
        const reg = await getRegistration();
        const sub = await reg.pushManager.getSubscription();
        if (sub) await savePushSubscriptionAction(sub.toJSON(), navigator.userAgent);
      } catch {
        // Không sao — lần sau thử lại.
      }
    })();
  }, []);
  return null;
}
