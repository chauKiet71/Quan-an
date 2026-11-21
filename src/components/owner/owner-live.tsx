"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { useLive, LiveDot, type LiveEvent } from "@/components/live/live-refresh";
import { cn } from "@/lib/utils";
import { loadPrinterConfig } from "@/lib/printer/config";
import { printErrorMessage, printTarget } from "@/lib/printer/client";

/** Chuông báo bằng Web Audio (không cần file âm thanh). */
function chime(ctx: AudioContext, urgent = false) {
  const notes = urgent ? [880, 660, 880, 660] : [660, 880, 1320];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.16;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  });
}

const SOUND_KEY = "owner:sound";
const PRINTED_KEY = "printer:printed-rounds";

/**
 * Tự in phiếu bếp cho đợt gọi món mới (nếu bật trong Cài đặt → Máy in).
 * Nhiều tab cùng nghe sự kiện → khóa Web Locks + đánh dấu trong localStorage để mỗi đợt chỉ in 1 lần.
 */
async function autoPrintKitchen(roundId: string, onError: (msg: string) => void) {
  const run = async () => {
    const cfg = loadPrinterConfig();
    if (!cfg.autoKitchen) return;
    const printed: string[] = JSON.parse(localStorage.getItem(PRINTED_KEY) ?? "[]");
    if (printed.includes(roundId)) return;
    localStorage.setItem(PRINTED_KEY, JSON.stringify([roundId, ...printed].slice(0, 100)));
    try {
      await printTarget({ kind: "round", roundId }, cfg);
    } catch (e) {
      onError(`Không tự in được phiếu bếp: ${printErrorMessage(e)}`);
    }
  };
  if (navigator.locks) await navigator.locks.request("printer:auto-kitchen", run);
  else await run();
}

/**
 * Nghe sự kiện của quán: tự tải lại dữ liệu, hiện thông báo, và rung chuông khi
 * có món mới / có bàn đòi tính tiền. Trình duyệt chỉ cho phát âm thanh sau khi
 * người dùng bấm 1 lần, nên cần nút "Bật chuông".
 */
export function OwnerLive() {
  const toast = useToast();
  const audio = useRef<AudioContext | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const [flash, setFlash] = useState(false);

  const ensureAudio = useCallback(() => {
    audio.current ??= new AudioContext();
    if (audio.current.state === "suspended") void audio.current.resume();
    return audio.current;
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- đọc localStorage chỉ có ở client
    setSoundOn(localStorage.getItem(SOUND_KEY) === "1");
  }, []);

  // Sau khi tải lại trang, AudioContext cần 1 tương tác để mở lại.
  useEffect(() => {
    if (!soundOn) return;
    const unlock = () => ensureAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, [soundOn, ensureAudio]);

  const onEvent = useCallback(
    (e: LiveEvent) => {
      const urgent = e.type === "checkout_requested";
      if (e.type === "round_added") {
        toast("success", `${e.tableName ?? "Một bàn"} vừa gọi món mới!`);
        if (e.roundId) void autoPrintKitchen(e.roundId, (msg) => toast("error", msg));
      }
      else if (urgent) toast("success", `${e.tableName ?? "Một bàn"} yêu cầu tính tiền`);
      else if (e.type === "item_removed") toast("success", `${e.tableName ?? "Một bàn"} vừa xóa 1 món`);
      else return;
      setFlash(true);
      setTimeout(() => setFlash(false), 1200);
      if (soundOn && audio.current) chime(audio.current, urgent);
    },
    [soundOn, toast],
  );

  const connected = useLive("/api/sse/owner", onEvent);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    localStorage.setItem(SOUND_KEY, next ? "1" : "0");
    if (next) chime(ensureAudio());
  };

  return (
    <div className="flex items-center gap-3">
      <span className="hidden sm:inline-flex">
        <LiveDot connected={connected} />
      </span>
      <button
        onClick={toggleSound}
        aria-pressed={soundOn}
        aria-label={soundOn ? "Tắt chuông báo" : "Bật chuông báo"}
        className={cn(
          "press flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ring-ink/5 transition-colors",
          soundOn ? "bg-forest text-white" : "bg-paper text-ink-soft",
          flash && "animate-pulse-ring",
        )}
      >
        {soundOn ? <Bell className={cn("size-4", flash && "animate-wiggle")} /> : <BellOff className="size-4" />}
        <span className="hidden sm:inline">{soundOn ? "Chuông bật" : "Bật chuông"}</span>
      </button>
    </div>
  );
}
