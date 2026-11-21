"use client";

import { useCallback, useSyncExternalStore } from "react";
import { parseReceiptWidth, type ReceiptWidth } from "@/lib/receipt";

/**
 * Cài đặt máy in lưu theo TỪNG MÁY (localStorage), vì mỗi quầy/máy tính nối một máy in khác nhau.
 */

export type ConnectorId = "browser" | "usb" | "serial" | "bluetooth" | "agent" | "rawbt";
/** Cách in chữ khi gửi ESC/POS: raster = vẽ thành ảnh (luôn đúng dấu), cp1258 = bảng mã tiếng Việt, ascii = bỏ dấu. */
export type TextMode = "raster" | "cp1258" | "ascii";

export type PrinterConfig = {
  connector: ConnectorId;
  width: ReceiptWidth;
  textMode: TextMode;
  /** Số bảng mã WPC1258 cho lệnh ESC t (Epson = 52; hãng khác xem trang tự in của máy). */
  codePage: number;
  nativeQr: boolean;
  cut: boolean;
  openDrawer: boolean;
  /** Web Serial: tốc độ cổng COM (máy in nhiệt thường 9600 hoặc 115200; Bluetooth SPP bỏ qua). */
  baudRate: number;
  /** Agent in qua mạng LAN. */
  agentUrl: string;
  agentTarget: string;
  agentToken: string;
  /** Tự in phiếu bếp khi khách gọi thêm đợt món (máy này phải đang mở trang chủ quán). */
  autoKitchen: boolean;
};

export const DEFAULT_PRINTER_CONFIG: PrinterConfig = {
  connector: "browser",
  width: 80,
  textMode: "raster",
  codePage: 52,
  nativeQr: false,
  cut: true,
  openDrawer: false,
  baudRate: 9600,
  agentUrl: "http://127.0.0.1:9123",
  agentTarget: "192.168.1.100:9100",
  agentToken: "",
  autoKitchen: false,
};

export const CONNECTORS: Record<ConnectorId, { label: string; short: string; hint: string }> = {
  browser: {
    label: "Hộp thoại in của trình duyệt",
    short: "Trình duyệt",
    hint: "Chạy với mọi máy in đã cài driver trên máy tính/điện thoại (USB, LAN, Bluetooth). Mặc định, an toàn nhất.",
  },
  usb: {
    label: "USB trực tiếp (WebUSB)",
    short: "USB",
    hint: "Chrome/Edge gửi lệnh thẳng qua cổng USB, không cần driver, không hiện hộp thoại in. Trên Windows, máy đã cài driver hãng có thể bị khóa — xem hướng dẫn.",
  },
  serial: {
    label: "Cổng COM / Bluetooth cổ điển (Web Serial)",
    short: "COM",
    hint: "Máy in cổng COM, USB giả lập COM, hoặc Bluetooth cổ điển đã ghép đôi trong Windows/macOS (hiện thành cổng COM).",
  },
  bluetooth: {
    label: "Bluetooth BLE (Web Bluetooth)",
    short: "Bluetooth",
    hint: "Máy in cầm tay/mini dùng Bluetooth Low Energy. Chrome trên Android, Windows, macOS. Mỗi lần mở lại trình duyệt cần bấm kết nối lại.",
  },
  agent: {
    label: "Máy in mạng LAN / Wi-Fi (qua agent)",
    short: "LAN",
    hint: "Chạy chương trình nhỏ print-agent trên máy tính của quán; nó chuyển lệnh tới máy in IP (cổng 9100) hoặc máy in chia sẻ trong Windows.",
  },
  rawbt: {
    label: "Android: ứng dụng RawBT (máy POS Sunmi…)",
    short: "RawBT",
    hint: "Trên điện thoại/máy POS Android, cài app RawBT; app nhận lệnh và in qua Bluetooth, USB, LAN hoặc máy in gắn sẵn trong máy POS.",
  },
};

export const TEXT_MODES: Record<TextMode, { label: string; hint: string }> = {
  raster: { label: "In dạng ảnh (khuyên dùng)", hint: "Vẽ chữ thành ảnh: tiếng Việt luôn đúng dấu trên mọi máy. Chậm hơn một chút qua Bluetooth." },
  cp1258: { label: "Bảng mã tiếng Việt (WPC1258)", hint: "Nhanh, nét. Chỉ dùng khi máy có bảng mã 1258 — xem số bảng mã trên trang tự in của máy." },
  ascii: { label: "Không dấu", hint: "Bỏ dấu tiếng Việt. Máy nào cũng in được, nhanh nhất." },
};

const KEY = "printer:config";
const LEGACY_WIDTH_KEY = "receipt:width";
const EVENT = "printer-config";

function parse(raw: string | null, legacyWidth: string | null): PrinterConfig {
  const base = { ...DEFAULT_PRINTER_CONFIG, width: parseReceiptWidth(legacyWidth ?? undefined) };
  if (!raw) return base;
  try {
    const v = JSON.parse(raw) as Partial<PrinterConfig>;
    const cfg = { ...base, ...v, width: parseReceiptWidth(v.width ?? base.width) };
    if (!(cfg.connector in CONNECTORS)) cfg.connector = "browser";
    if (!(cfg.textMode in TEXT_MODES)) cfg.textMode = "raster";
    cfg.codePage = Math.min(255, Math.max(0, Math.round(Number(cfg.codePage) || 0)));
    cfg.baudRate = Math.round(Number(cfg.baudRate) || DEFAULT_PRINTER_CONFIG.baudRate);
    return cfg;
  } catch {
    return base;
  }
}

let cache: { raw: string | null; legacy: string | null; value: PrinterConfig } | null = null;

export function loadPrinterConfig(): PrinterConfig {
  if (typeof window === "undefined") return DEFAULT_PRINTER_CONFIG;
  const raw = localStorage.getItem(KEY);
  const legacy = localStorage.getItem(LEGACY_WIDTH_KEY);
  if (!cache || cache.raw !== raw || cache.legacy !== legacy) cache = { raw, legacy, value: parse(raw, legacy) };
  return cache.value;
}

export function savePrinterConfig(patch: Partial<PrinterConfig>) {
  const next = { ...loadPrinterConfig(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
  return next;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** Cài đặt máy in hiện tại của máy này; đồng bộ giữa các tab. */
export function usePrinterConfig() {
  const config = useSyncExternalStore(subscribe, loadPrinterConfig, () => DEFAULT_PRINTER_CONFIG);
  const update = useCallback((patch: Partial<PrinterConfig>) => savePrinterConfig(patch), []);
  return [config, update] as const;
}
