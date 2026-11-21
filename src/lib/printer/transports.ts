"use client";

import type { ConnectorId, PrinterConfig } from "./config";

/**
 * Các "bộ kết nối" gửi byte ESC/POS tới máy in. Chỉ chạy trong trình duyệt.
 * WebUSB / Web Serial / Web Bluetooth chỉ có trên Chrome, Edge, Opera (không có trên Safari, Firefox)
 * và chỉ chạy trên HTTPS hoặc localhost.
 */

// ── Kiểu tối thiểu cho các Web API chưa có trong lib.dom của TypeScript ──
type USBEndpoint = { endpointNumber: number; direction: "in" | "out"; type: "bulk" | "interrupt" | "isochronous" };
type USBAlternate = { interfaceClass: number; endpoints: USBEndpoint[] };
type USBInterface = { interfaceNumber: number; alternate: USBAlternate };
type USBDevice = {
  vendorId: number;
  productId: number;
  productName?: string;
  manufacturerName?: string;
  opened: boolean;
  configuration: { interfaces: USBInterface[] } | null;
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(n: number): Promise<void>;
  claimInterface(n: number): Promise<void>;
  releaseInterface(n: number): Promise<void>;
  transferOut(endpoint: number, data: BufferSource): Promise<{ status: string }>;
};
type USB = { requestDevice(o: { filters: object[] }): Promise<USBDevice>; getDevices(): Promise<USBDevice[]> };

type SerialPort = {
  writable: WritableStream<Uint8Array> | null;
  open(o: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  getInfo(): { usbVendorId?: number; usbProductId?: number };
};
type Serial = { requestPort(o?: object): Promise<SerialPort>; getPorts(): Promise<SerialPort[]> };

type BTCharacteristic = {
  uuid: string;
  properties: { write: boolean; writeWithoutResponse: boolean };
  writeValueWithResponse(v: BufferSource): Promise<void>;
  writeValueWithoutResponse(v: BufferSource): Promise<void>;
};
type BTService = { uuid: string; getCharacteristics(): Promise<BTCharacteristic[]> };
type BTServer = { connected: boolean; connect(): Promise<BTServer>; getPrimaryServices(): Promise<BTService[]> };
type BTDevice = { id: string; name?: string; gatt?: BTServer };
type Bluetooth = {
  requestDevice(o: { acceptAllDevices: boolean; optionalServices: string[] }): Promise<BTDevice>;
  getDevices?(): Promise<BTDevice[]>;
};

type Nav = Navigator & { usb?: USB; serial?: Serial; bluetooth?: Bluetooth };
const nav = () => navigator as Nav;

export class PrinterError extends Error {}

type Bytes = Uint8Array<ArrayBuffer>;

/** Trình duyệt hiện tại có hỗ trợ bộ kết nối này không (null = được; chuỗi = lý do không được). */
export function connectorUnsupported(id: ConnectorId): string | null {
  if (typeof window === "undefined") return null;
  const needsSecure = id === "usb" || id === "serial" || id === "bluetooth";
  if (needsSecure && !window.isSecureContext) return "Cần mở trang bằng HTTPS (hoặc localhost).";
  if (id === "usb" && !nav().usb) return "Trình duyệt này không có WebUSB — dùng Chrome hoặc Edge trên máy tính/Android.";
  if (id === "serial" && !nav().serial) return "Trình duyệt này không có Web Serial — dùng Chrome hoặc Edge trên máy tính.";
  if (id === "bluetooth" && !nav().bluetooth) return "Trình duyệt này không có Web Bluetooth — dùng Chrome trên Android/Windows/macOS.";
  if (id === "rawbt" && !/Android/i.test(navigator.userAgent)) return "RawBT chỉ dùng trên điện thoại / máy POS Android.";
  return null;
}

/** Bộ kết nối cần bấm "Chọn máy in" (cấp quyền) trước khi in. */
export const NEEDS_PAIRING: ConnectorId[] = ["usb", "serial", "bluetooth"];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ───────────────────────────── WebUSB ─────────────────────────────

const USB_KEY = "printer:usb";
const PRINTER_CLASS = 7;

function findOutEndpoint(dev: USBDevice) {
  const ifaces = dev.configuration?.interfaces ?? [];
  // Ưu tiên interface lớp "Printer", rồi tới interface của hãng có endpoint bulk OUT.
  const sorted = [...ifaces].sort((a, b) => Number(b.alternate.interfaceClass === PRINTER_CLASS) - Number(a.alternate.interfaceClass === PRINTER_CLASS));
  for (const iface of sorted) {
    const ep = iface.alternate.endpoints.find((e) => e.direction === "out" && e.type === "bulk");
    if (ep) return { iface: iface.interfaceNumber, endpoint: ep.endpointNumber };
  }
  return null;
}

async function pairUsb() {
  const dev = await nav().usb!.requestDevice({ filters: [] });
  localStorage.setItem(USB_KEY, `${dev.vendorId}:${dev.productId}`);
  return dev.productName || dev.manufacturerName || "Máy in USB";
}

async function getUsb(): Promise<USBDevice> {
  const saved = localStorage.getItem(USB_KEY);
  const devices = await nav().usb!.getDevices();
  const dev = devices.find((d) => `${d.vendorId}:${d.productId}` === saved) ?? devices[0];
  if (!dev) throw new PrinterError("Chưa chọn máy in USB. Vào Cài đặt → Máy in → Chọn máy in.");
  return dev;
}

async function sendUsb(bytes: Bytes) {
  const dev = await getUsb();
  try {
    if (!dev.opened) await dev.open();
    if (!dev.configuration) await dev.selectConfiguration(1);
    const out = findOutEndpoint(dev);
    if (!out) throw new PrinterError("Thiết bị USB này không phải máy in (không có cổng gửi dữ liệu).");
    await dev.claimInterface(out.iface);
    for (let i = 0; i < bytes.length; i += 4096) {
      await dev.transferOut(out.endpoint, bytes.subarray(i, i + 4096));
    }
    await dev.releaseInterface(out.iface).catch(() => {});
  } catch (e) {
    if (e instanceof PrinterError) throw e;
    const msg = e instanceof Error ? e.message : String(e);
    if (/access denied|claim|SecurityError/i.test(msg)) {
      throw new PrinterError(
        "Windows đang giữ máy in USB bằng driver của hãng nên trình duyệt không mở được. Dùng kết nối \"Trình duyệt\" hoặc agent LAN (máy in chia sẻ), hoặc đổi driver sang WinUSB bằng Zadig.",
      );
    }
    throw new PrinterError(`Lỗi USB: ${msg}`);
  } finally {
    await dev.close().catch(() => {});
  }
}

// ───────────────────────────── Web Serial ─────────────────────────────

const SERIAL_KEY = "printer:serial";
let openPort: SerialPort | null = null;

async function pairSerial() {
  const port = await nav().serial!.requestPort();
  const info = port.getInfo();
  localStorage.setItem(SERIAL_KEY, `${info.usbVendorId ?? ""}:${info.usbProductId ?? ""}`);
  if (openPort && openPort !== port) await openPort.close().catch(() => {});
  openPort = null;
  return info.usbVendorId ? `Cổng COM USB ${info.usbVendorId.toString(16)}:${info.usbProductId?.toString(16)}` : "Cổng COM / Bluetooth";
}

async function sendSerial(bytes: Bytes, baudRate: number) {
  const saved = localStorage.getItem(SERIAL_KEY);
  const ports = await nav().serial!.getPorts();
  const port =
    ports.find((p) => {
      const i = p.getInfo();
      return `${i.usbVendorId ?? ""}:${i.usbProductId ?? ""}` === saved;
    }) ?? ports[0];
  if (!port) throw new PrinterError("Chưa chọn cổng COM. Vào Cài đặt → Máy in → Chọn máy in.");
  try {
    if (!port.writable) await port.open({ baudRate });
    openPort = port;
    const writer = port.writable!.getWriter();
    try {
      // Ghi từng đoạn để máy chậm (9600 baud, Bluetooth) không tràn bộ đệm.
      for (let i = 0; i < bytes.length; i += 1024) await writer.write(bytes.subarray(i, i + 1024));
    } finally {
      writer.releaseLock();
    }
  } catch (e) {
    openPort = null;
    await port.close().catch(() => {});
    throw new PrinterError(`Lỗi cổng COM: ${e instanceof Error ? e.message : String(e)}. Kiểm tra máy in đã bật và không bị chương trình khác dùng.`);
  }
}

// ───────────────────────────── Web Bluetooth (BLE) ─────────────────────────────

/** Các service ghi dữ liệu hay gặp trên máy in nhiệt Bluetooth LE (Xprinter, Gprinter, máy in mini Trung Quốc…). */
const BLE_SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
  "0000ae30-0000-1000-8000-00805f9b34fb",
];

let ble: { device: BTDevice; char: BTCharacteristic | null } | null = null;

async function findWritable(server: BTServer) {
  for (const svc of await server.getPrimaryServices()) {
    for (const c of await svc.getCharacteristics()) {
      if (c.properties.write || c.properties.writeWithoutResponse) return c;
    }
  }
  return null;
}

async function pairBluetooth() {
  const device = await nav().bluetooth!.requestDevice({ acceptAllDevices: true, optionalServices: BLE_SERVICES });
  ble = { device, char: null };
  await bleCharacteristic();
  return device.name || "Máy in Bluetooth";
}

async function bleCharacteristic(): Promise<BTCharacteristic> {
  if (!ble) {
    // Chrome bản mới cho lấy lại thiết bị đã cấp quyền mà không cần bấm chọn lại.
    const known = (await nav().bluetooth!.getDevices?.().catch(() => [])) ?? [];
    if (known[0]) ble = { device: known[0], char: null };
  }
  if (!ble?.device.gatt) throw new PrinterError("Chưa kết nối máy in Bluetooth. Vào Cài đặt → Máy in → Chọn máy in.");
  if (!ble.device.gatt.connected) {
    await ble.device.gatt.connect();
    ble.char = null;
  }
  ble.char ??= await findWritable(ble.device.gatt);
  if (!ble.char) throw new PrinterError("Không tìm thấy kênh in trên thiết bị Bluetooth này.");
  return ble.char;
}

async function sendBluetooth(bytes: Bytes) {
  let char: BTCharacteristic;
  try {
    char = await bleCharacteristic();
  } catch (e) {
    if (e instanceof PrinterError) throw e;
    throw new PrinterError("Không kết nối được máy in Bluetooth. Bật máy in, để gần hơn, rồi bấm Chọn máy in lại.");
  }
  const withResponse = char.properties.write;
  const size = withResponse ? 180 : 100;
  for (let i = 0; i < bytes.length; i += size) {
    const chunk = bytes.slice(i, i + size);
    if (withResponse) await char.writeValueWithResponse(chunk);
    else {
      await char.writeValueWithoutResponse(chunk);
      await sleep(8); // cho máy in kịp xử lý
    }
  }
}

// ───────────────────────────── Agent LAN ─────────────────────────────

export async function agentHealth(cfg: Pick<PrinterConfig, "agentUrl" | "agentToken">) {
  const res = await fetch(`${cfg.agentUrl.replace(/\/+$/, "")}/health`, {
    headers: cfg.agentToken ? { "X-Agent-Token": cfg.agentToken } : {},
  });
  if (!res.ok) throw new PrinterError(`Agent trả lỗi ${res.status}`);
  return (await res.json()) as { ok: boolean; version: string };
}

async function sendAgent(bytes: Bytes, cfg: PrinterConfig) {
  const url = `${cfg.agentUrl.replace(/\/+$/, "")}/print?target=${encodeURIComponent(cfg.agentTarget.trim())}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      body: bytes,
      headers: { "Content-Type": "application/octet-stream", ...(cfg.agentToken ? { "X-Agent-Token": cfg.agentToken } : {}) },
    });
  } catch {
    throw new PrinterError(`Không gọi được agent in ở ${cfg.agentUrl}. Kiểm tra chương trình print-agent đang chạy trên máy này.`);
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new PrinterError(body?.error ?? `Agent báo lỗi ${res.status}`);
  }
}

// ───────────────────────────── RawBT (Android) ─────────────────────────────

function toBase64(bytes: Uint8Array) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function sendRawBt(bytes: Bytes) {
  // Ứng dụng RawBT nhận lệnh ESC/POS qua intent rồi in ra máy đã chọn trong app.
  window.location.href = `intent:base64,${toBase64(bytes)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}

// ───────────────────────────── Chung ─────────────────────────────

/** Mở hộp thoại cấp quyền / chọn máy in. Phải gọi từ một cú bấm của người dùng. Trả về tên thiết bị. */
export async function pairPrinter(id: ConnectorId): Promise<string> {
  const why = connectorUnsupported(id);
  if (why) throw new PrinterError(why);
  try {
    if (id === "usb") return await pairUsb();
    if (id === "serial") return await pairSerial();
    if (id === "bluetooth") return await pairBluetooth();
  } catch (e) {
    if (e instanceof PrinterError) throw e;
    if (e instanceof Error && e.name === "NotFoundError") throw new PrinterError("Bạn chưa chọn máy in nào.");
    throw new PrinterError(e instanceof Error ? e.message : String(e));
  }
  return "";
}

export async function sendBytes(cfg: PrinterConfig, input: Uint8Array) {
  const why = connectorUnsupported(cfg.connector);
  if (why) throw new PrinterError(why);
  const bytes: Bytes = new Uint8Array(input);
  switch (cfg.connector) {
    case "usb":
      return sendUsb(bytes);
    case "serial":
      return sendSerial(bytes, cfg.baudRate);
    case "bluetooth":
      return sendBluetooth(bytes);
    case "agent":
      return sendAgent(bytes, cfg);
    case "rawbt":
      return sendRawBt(bytes);
    case "browser":
      throw new PrinterError("Kết nối trình duyệt không gửi lệnh ESC/POS");
  }
}
