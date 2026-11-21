"use client";

import { CONNECTORS, TEXT_MODES, type PrinterConfig } from "./config";
import {
  finishJob,
  kitchenTicketDoc,
  receiptDoc,
  renderEscPos,
  testPageDoc,
  type KitchenTicketJob,
  type PrintDoc,
  type ReceiptJob,
} from "./document";
import { EscPosBuilder } from "./escpos";
import { renderRaster } from "./raster";
import { PrinterError, sendBytes } from "./transports";

/** Lớp in chung: chọn bộ kết nối theo cài đặt của máy này. */

export type PrintTarget = { kind: "bill"; billId: string } | { kind: "round"; roundId: string } | { kind: "test" };

function pageUrl(t: PrintTarget, width: number) {
  const q = `?w=${width}&t=${Date.now()}`;
  if (t.kind === "bill") return `/print/bills/${encodeURIComponent(t.billId)}${q}`;
  if (t.kind === "round") return `/print/rounds/${encodeURIComponent(t.roundId)}${q}`;
  return `/print/test${q}`;
}

let frame: HTMLIFrameElement | null = null;

/** Nạp trang in vào iframe ẩn rồi mở hộp thoại in — không rời trang hiện tại. */
function printViaBrowser(url: string) {
  return new Promise<void>((resolve, reject) => {
    frame?.remove();
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    f.src = url;
    f.onload = async () => {
      try {
        const win = f.contentWindow!;
        await win.document.fonts?.ready;
        if (!win.document.querySelector(".receipt")) throw new Error("no receipt");
        win.focus();
        win.print();
        resolve();
      } catch {
        reject(new PrinterError("Không mở được trang in, thử lại nhé"));
      }
    };
    document.body.appendChild(f);
    frame = f;
  });
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new PrinterError(res.status === 404 ? "Không tìm thấy dữ liệu để in" : `Lỗi tải dữ liệu in (${res.status})`);
  return (await res.json()) as T;
}

const nowText = () =>
  new Date().toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });

async function loadDoc(t: PrintTarget, cfg: PrinterConfig): Promise<PrintDoc> {
  if (t.kind === "bill") return receiptDoc(await fetchJson<ReceiptJob>(`/api/owner/bills/${encodeURIComponent(t.billId)}/receipt`));
  if (t.kind === "round") return kitchenTicketDoc(await fetchJson<KitchenTicketJob>(`/api/owner/rounds/${encodeURIComponent(t.roundId)}/ticket`));
  return testPageDoc({
    width: cfg.width,
    connector: CONNECTORS[cfg.connector].short,
    textMode: cfg.textMode === "cp1258" ? `WPC1258 (ESC t ${cfg.codePage})` : TEXT_MODES[cfg.textMode].label.replace(/ \(.*\)$/, ""),
    printedAt: nowText(),
  });
}

/** Tài liệu → byte ESC/POS theo cách in chữ đã chọn. Phiếu bếp không mở két. */
export function docToBytes(doc: PrintDoc, cfg: PrinterConfig, opts: { openDrawer?: boolean } = {}) {
  const openDrawer = opts.openDrawer ?? false;
  if (cfg.textMode === "raster") {
    const b = new EscPosBuilder().init().image(renderRaster(doc, cfg.width));
    return finishJob(b, { cut: cfg.cut, openDrawer }).build();
  }
  return renderEscPos(doc, {
    width: cfg.width,
    encoding: cfg.textMode,
    codePage: cfg.codePage,
    nativeQr: cfg.nativeQr,
    cut: cfg.cut,
    openDrawer,
  });
}

export async function printTarget(t: PrintTarget, cfg: PrinterConfig) {
  if (cfg.connector === "browser") return printViaBrowser(pageUrl(t, cfg.width));
  const doc = await loadDoc(t, cfg);
  // Két tiền chỉ mở khi in hóa đơn, không mở khi in phiếu bếp / in thử.
  await sendBytes(cfg, docToBytes(doc, cfg, { openDrawer: cfg.openDrawer && t.kind === "bill" }));
}

export function printErrorMessage(e: unknown) {
  if (e instanceof PrinterError) return e.message;
  return `Không in được: ${e instanceof Error ? e.message : String(e)}`;
}
