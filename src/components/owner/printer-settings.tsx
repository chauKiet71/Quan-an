"use client";

import { useState, useSyncExternalStore } from "react";
import { Bluetooth, Cable, Check, Globe, Link2, Network, Printer, Smartphone, Usb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { RECEIPT_WIDTHS } from "@/lib/receipt";
import { CONNECTORS, TEXT_MODES, usePrinterConfig, type ConnectorId, type TextMode } from "@/lib/printer/config";
import { agentHealth, connectorUnsupported, NEEDS_PAIRING, pairPrinter } from "@/lib/printer/transports";
import { printErrorMessage, printTarget } from "@/lib/printer/client";
import { cn } from "@/lib/utils";

const ICONS: Record<ConnectorId, typeof Printer> = {
  browser: Globe,
  usb: Usb,
  serial: Cable,
  bluetooth: Bluetooth,
  agent: Network,
  rawbt: Smartphone,
};

const DEVICE_KEY = (id: ConnectorId) => `printer:device:${id}`;
const noop = () => () => {};

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-forest-3",
          checked ? "bg-forest" : "bg-ink/15",
        )}
      >
        <span className={cn("size-5 rounded-full bg-white shadow transition-transform", checked && "translate-x-4")} />
      </span>
      <span>
        <span className="block text-sm font-bold">{label}</span>
        {hint && <span className="block text-sm text-ink-soft">{hint}</span>}
      </span>
    </label>
  );
}

/**
 * Cài đặt máy in cho MÁY NÀY (lưu trong trình duyệt). Không nằm trong form cài đặt quán
 * vì mỗi máy tính/điện thoại ở quầy có thể nối một máy in khác.
 */
export function PrinterSettings() {
  const toast = useToast();
  const [cfg, update] = usePrinterConfig();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [busy, setBusy] = useState<"pair" | "test" | "agent" | null>(null);
  const [deviceNames, setDeviceNames] = useState<Partial<Record<ConnectorId, string>>>({});

  const deviceName = (id: ConnectorId) => deviceNames[id] ?? (mounted ? localStorage.getItem(DEVICE_KEY(id)) : null);
  const unsupported = (id: ConnectorId) => (mounted ? connectorUnsupported(id) : null);
  const escpos = cfg.connector !== "browser";
  const why = unsupported(cfg.connector);

  const pair = async () => {
    setBusy("pair");
    try {
      const name = await pairPrinter(cfg.connector);
      localStorage.setItem(DEVICE_KEY(cfg.connector), name);
      setDeviceNames((d) => ({ ...d, [cfg.connector]: name }));
      toast("success", `Đã chọn: ${name}`);
    } catch (e) {
      toast("error", printErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const test = async () => {
    setBusy("test");
    try {
      await printTarget({ kind: "test" }, cfg);
      if (escpos) toast("success", "Đã gửi trang in thử");
    } catch (e) {
      toast("error", printErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const checkAgent = async () => {
    setBusy("agent");
    try {
      const h = await agentHealth(cfg);
      toast("success", `Agent đang chạy (phiên bản ${h.version})`);
    } catch (e) {
      toast("error", `Không gọi được agent: ${printErrorMessage(e)}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <section id="may-in" className="pop scroll-mt-20 space-y-5 rounded-3xl bg-paper p-5">
      <div>
        <h3 className="flex items-center gap-2 text-xl font-extrabold">
          <Printer className="size-5" /> Máy in
        </h3>
        <p className="text-sm text-ink-soft">
          Cài đặt riêng cho máy tính / điện thoại này (lưu trong trình duyệt). Máy khác ở quầy khác cài riêng. Tự động lưu khi đổi.
        </p>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-2 text-sm font-bold">Kiểu kết nối</legend>
        {(Object.keys(CONNECTORS) as ConnectorId[]).map((id) => {
          const Icon = ICONS[id];
          const active = cfg.connector === id;
          const reason = unsupported(id);
          return (
            <label
              key={id}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-2xl p-3 ring-1 transition-colors",
                active ? "bg-forest/5 ring-forest" : "ring-ink/10 hover:bg-canvas",
              )}
            >
              <input type="radio" name="connector" className="sr-only" checked={active} onChange={() => update({ connector: id })} />
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", active ? "bg-forest text-white" : "bg-canvas text-ink-soft")}>
                <Icon className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[15px] font-semibold">
                  {CONNECTORS[id].label}
                  {id === "browser" && <span className="rounded-full bg-lime px-2 py-0.5 text-[11px] font-bold">Mặc định</span>}
                </span>
                <span className="block text-sm text-ink-soft">{CONNECTORS[id].hint}</span>
                {reason && <span className="mt-1 block text-sm font-semibold text-tomato-dark">{reason}</span>}
              </span>
              {active && <Check className="mt-1 size-5 shrink-0 text-forest" aria-hidden />}
            </label>
          );
        })}
      </fieldset>

      <div className="space-y-1.5">
        <span className="block text-sm font-bold">Khổ giấy</span>
        <div className="inline-flex rounded-xl bg-canvas p-1" role="radiogroup" aria-label="Khổ giấy">
          {RECEIPT_WIDTHS.map((w) => (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={cfg.width === w}
              onClick={() => update({ width: w })}
              className={cn("h-9 rounded-lg px-4 text-sm font-bold", cfg.width === w ? "bg-paper text-ink shadow-sm" : "text-ink-soft")}
            >
              {w}mm
            </button>
          ))}
        </div>
        <p className="text-sm text-ink-soft">58mm: máy mini, cầm tay, máy POS Android. 80mm: máy để quầy có dao cắt.</p>
      </div>

      {NEEDS_PAIRING.includes(cfg.connector) && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-canvas p-3">
          <Button variant="dark" onClick={pair} loading={busy === "pair"} disabled={!!why}>
            <Link2 className="size-4" /> Chọn máy in
          </Button>
          <span className="text-sm text-ink-soft">
            {deviceName(cfg.connector) ? (
              <>
                Đã chọn: <b className="text-ink">{deviceName(cfg.connector)}</b>
              </>
            ) : (
              "Bấm để trình duyệt hiện danh sách máy in và cấp quyền."
            )}
          </span>
        </div>
      )}

      {cfg.connector === "serial" && (
        <Field label="Tốc độ cổng (baud)" htmlFor="baud" hint="Thường là 9600 hoặc 115200 — xem trang tự in của máy. Bluetooth không cần quan tâm.">
          <Select id="baud" value={cfg.baudRate} onChange={(e) => update({ baudRate: Number(e.target.value) })}>
            {[9600, 19200, 38400, 57600, 115200].map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {cfg.connector === "agent" && (
        <div className="space-y-4 rounded-2xl bg-canvas p-3">
          <Field label="Địa chỉ agent" htmlFor="agentUrl" hint="Chạy print-agent trên chính máy này rồi để mặc định http://127.0.0.1:9123">
            <Input id="agentUrl" value={cfg.agentUrl} onChange={(e) => update({ agentUrl: e.target.value })} placeholder="http://127.0.0.1:9123" />
          </Field>
          <Field
            label="Máy in"
            htmlFor="agentTarget"
            hint="IP:cổng của máy in mạng (vd 192.168.1.100:9100), hoặc tên máy in chia sẻ trong Windows (vd \\localhost\XP80)."
          >
            <Input id="agentTarget" value={cfg.agentTarget} onChange={(e) => update({ agentTarget: e.target.value })} placeholder="192.168.1.100:9100" />
          </Field>
          <Field label="Mã bảo vệ (nếu có)" htmlFor="agentToken" hint="Trùng với PRINT_AGENT_TOKEN khi chạy agent. Để trống nếu không đặt.">
            <Input id="agentToken" value={cfg.agentToken} onChange={(e) => update({ agentToken: e.target.value })} autoComplete="off" />
          </Field>
          <Button variant="white" size="sm" onClick={checkAgent} loading={busy === "agent"}>
            Kiểm tra agent
          </Button>
        </div>
      )}

      {escpos && (
        <div className="space-y-4">
          <Field label="In tiếng Việt" htmlFor="textMode" hint={TEXT_MODES[cfg.textMode].hint}>
            <Select id="textMode" value={cfg.textMode} onChange={(e) => update({ textMode: e.target.value as TextMode })}>
              {(Object.keys(TEXT_MODES) as TextMode[]).map((m) => (
                <option key={m} value={m}>
                  {TEXT_MODES[m].label}
                </option>
              ))}
            </Select>
          </Field>
          {cfg.textMode === "cp1258" && (
            <Field
              label="Số bảng mã WPC1258 (ESC t n)"
              htmlFor="codePage"
              hint="Epson TM: 52. Xprinter/Gprinter/Antech: xem trang tự kiểm tra (tắt máy, giữ FEED rồi bật) tìm dòng 1258/Vietnamese; hay gặp 27, 52 hoặc 30. In thử sai dấu thì chọn In dạng ảnh."
            >
              <Input
                id="codePage"
                type="number"
                min={0}
                max={255}
                inputMode="numeric"
                value={cfg.codePage}
                onChange={(e) => update({ codePage: Number(e.target.value) })}
              />
            </Field>
          )}
          {cfg.textMode !== "raster" && (
            <Toggle
              checked={cfg.nativeQr}
              onChange={(v) => update({ nativeQr: v })}
              label="In mã QR bằng lệnh của máy"
              hint="Nhanh hơn. Tắt nếu máy in ra chữ lạ thay vì mã QR (máy 58mm đời cũ)."
            />
          )}
          <Toggle checked={cfg.cut} onChange={(v) => update({ cut: v })} label="Tự cắt giấy" hint="Máy không có dao cắt sẽ bỏ qua lệnh này." />
          <Toggle
            checked={cfg.openDrawer}
            onChange={(v) => update({ openDrawer: v })}
            label="Mở két tiền khi in hóa đơn"
            hint="Chỉ khi két nối vào cổng RJ11 của máy in."
          />
        </div>
      )}

      <Toggle
        checked={cfg.autoKitchen}
        onChange={(v) => update({ autoKitchen: v })}
        label="Tự in phiếu bếp khi có đợt gọi món mới"
        hint={
          cfg.connector === "browser"
            ? "Máy này phải đang mở trang chủ quán. Với kết nối Trình duyệt, mỗi phiếu sẽ hiện hộp thoại in — muốn in thẳng, mở Chrome với tham số --kiosk-printing."
            : "Máy này phải đang mở trang chủ quán. Mỗi đợt chỉ in một lần dù mở nhiều tab."
        }
      />

      <div className="flex flex-wrap items-center gap-3 border-t border-ink/10 pt-4">
        <Button onClick={test} loading={busy === "test"} disabled={!!why}>
          <Printer className="size-4" /> In thử
        </Button>
        <span className="text-sm text-ink-soft">
          Đang dùng: <b className="text-ink">{CONNECTORS[cfg.connector].short}</b> · {cfg.width}mm
        </span>
      </div>
    </section>
  );
}
