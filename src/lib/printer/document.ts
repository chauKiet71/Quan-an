import QRCode from "qrcode";
import { formatVND } from "@/lib/utils";
import type { ReceiptLine, ReceiptWidth } from "@/lib/receipt";
import { displayLength, type TextEncoding } from "./encoding";
import { EscPosBuilder, qrMatrixToBitmap, type Align } from "./escpos";

/**
 * Mô tả phiếu in độc lập với máy in. Cùng một tài liệu có thể in thành chữ ESC/POS
 * (nhanh, nét) hoặc vẽ thành ảnh raster (tiếng Việt luôn đúng dấu).
 */
export type TextSize = "normal" | "tall" | "big";
export type Block =
  | { t: "text"; text: string; align?: Align; bold?: boolean; size?: TextSize }
  | { t: "row"; left: string; right: string; bold?: boolean; size?: Exclude<TextSize, "big"> }
  | { t: "hr" }
  | { t: "qr"; data: string }
  | { t: "feed"; lines: number };
export type PrintDoc = Block[];

/** Khổ giấy → số điểm in và số cột chữ (font A 12×24). */
export const PAPER = {
  58: { dots: 384, cols: 32 },
  80: { dots: 576, cols: 48 },
} as const satisfies Record<ReceiptWidth, { dots: number; cols: number }>;

export function colsFor(width: ReceiptWidth, size: TextSize = "normal") {
  return size === "big" ? Math.floor(PAPER[width].cols / 2) : PAPER[width].cols;
}

// ───────────────────────────── Dữ liệu phiếu ─────────────────────────────

export type ReceiptJob = {
  restaurant: { name: string; address: string | null; phone: string | null };
  tableName: string;
  billCode: string;
  status: "OPEN" | "CHECKOUT_REQUESTED" | "PAID" | "CANCELLED";
  paymentMethod: "CASH" | "VIETQR" | null;
  cashTendered: number | null;
  openedAt: string;
  printedAt: string;
  lines: ReceiptLine[];
  total: number;
  qr: { payload: string; bankName: string; accountNo: string; accountName: string | null } | null;
};

export type KitchenTicketJob = {
  tableName: string;
  billCode: string;
  seq: number;
  createdAt: string;
  note: string | null;
  items: { name: string; quantity: number; options: string[]; note: string | null }[];
};

export function receiptDoc(r: ReceiptJob): PrintDoc {
  const paid = r.status === "PAID";
  const doc: PrintDoc = [{ t: "text", text: r.restaurant.name.toUpperCase(), align: "center", bold: true, size: "big" }];
  if (r.restaurant.address) doc.push({ t: "text", text: r.restaurant.address, align: "center" });
  if (r.restaurant.phone) doc.push({ t: "text", text: `ĐT: ${r.restaurant.phone}`, align: "center" });
  doc.push(
    { t: "feed", lines: 1 },
    { t: "text", text: paid ? "HÓA ĐƠN THANH TOÁN" : "PHIẾU TẠM TÍNH", align: "center", bold: true, size: "tall" },
    { t: "row", left: `Bàn: ${r.tableName}`, right: `Số: ${r.billCode}`, bold: true },
    { t: "text", text: `Giờ vào: ${r.openedAt}` },
    { t: "text", text: `In lúc: ${r.printedAt}` },
    { t: "hr" },
  );
  if (r.lines.length === 0) doc.push({ t: "text", text: "(Chưa có món)", align: "center" });
  for (const l of r.lines) {
    doc.push({ t: "text", text: l.name, bold: true });
    if (l.options.length > 0) doc.push({ t: "text", text: `  ${l.options.join(", ")}` });
    if (l.note) doc.push({ t: "text", text: `  Ghi chú: ${l.note}` });
    doc.push({ t: "row", left: `  ${l.quantity} x ${formatVND(l.unitPrice)}`, right: formatVND(l.amount) });
  }
  doc.push({ t: "hr" }, { t: "row", left: "TỔNG CỘNG", right: formatVND(r.total), bold: true, size: "tall" });
  if (paid && r.paymentMethod) {
    doc.push({ t: "row", left: "Thanh toán", right: r.paymentMethod === "CASH" ? "Tiền mặt" : "Chuyển khoản" });
  }
  if (r.paymentMethod === "CASH" && r.cashTendered != null) {
    doc.push(
      { t: "row", left: "Khách đưa", right: formatVND(r.cashTendered) },
      { t: "row", left: "Tiền thối", right: formatVND(Math.max(0, r.cashTendered - r.total)), bold: true },
    );
  }
  if (!paid && r.qr) {
    doc.push(
      { t: "hr" },
      { t: "text", text: "Quét mã để chuyển khoản", align: "center", bold: true },
      { t: "qr", data: r.qr.payload },
      { t: "text", text: `${r.qr.bankName} - ${r.qr.accountNo}`, align: "center" },
    );
    if (r.qr.accountName) doc.push({ t: "text", text: r.qr.accountName, align: "center" });
    doc.push({ t: "text", text: `Nội dung: ${r.billCode}`, align: "center" });
  }
  doc.push({ t: "hr" }, { t: "text", text: "Cảm ơn quý khách - hẹn gặp lại!", align: "center", bold: true });
  return doc;
}

export function kitchenTicketDoc(k: KitchenTicketJob): PrintDoc {
  const doc: PrintDoc = [
    { t: "text", text: "PHIẾU BẾP", align: "center", bold: true, size: "tall" },
    { t: "text", text: k.tableName, align: "center", bold: true, size: "big" },
    { t: "row", left: `Đợt ${k.seq} - #${k.billCode}`, right: k.createdAt },
    { t: "hr" },
  ];
  for (const i of k.items) {
    doc.push({ t: "text", text: `${i.quantity} x ${i.name}`, bold: true, size: "tall" });
    if (i.options.length > 0) doc.push({ t: "text", text: `   ${i.options.join(", ")}` });
    if (i.note) doc.push({ t: "text", text: `   >> ${i.note}`, bold: true });
  }
  if (k.note) doc.push({ t: "hr" }, { t: "text", text: `Ghi chú: ${k.note}`, bold: true });
  doc.push({ t: "hr" });
  return doc;
}

export function testPageDoc(info: { width: ReceiptWidth; connector: string; textMode: string; printedAt: string }): PrintDoc {
  const cols = PAPER[info.width].cols;
  return [
    { t: "text", text: "IN THỬ", align: "center", bold: true, size: "big" },
    { t: "text", text: "Máy in đã kết nối thành công", align: "center" },
    { t: "hr" },
    { t: "row", left: "Kết nối", right: info.connector },
    { t: "row", left: "Khổ giấy", right: `${info.width}mm (${cols} cột)` },
    { t: "row", left: "Chữ", right: info.textMode },
    { t: "row", left: "Lúc", right: info.printedAt },
    { t: "hr" },
    { t: "text", text: "Tiếng Việt:", bold: true },
    { t: "text", text: "Phở bò tái, cà phê sữa đá, bánh mì ốp la, chè đậu xanh, gỏi cuốn, nước ép ổi." },
    { t: "text", text: "àáảãạ ăằắẳẵặ âầấẩẫậ èéẻẽẹ êềếểễệ ìíỉĩị òóỏõọ ôồốổỗộ ơờớởỡợ ùúủũụ ưừứửữự ỳýỷỹỵ đ Đ" },
    { t: "text", text: "ĂÂÊÔƠƯ ẤỀỔỮỰ ₫" },
    { t: "hr" },
    { t: "text", text: "Thước cột (phải vừa 1 dòng):" },
    { t: "text", text: "1234567890".repeat(5).slice(0, cols) },
    { t: "text", text: "Chữ đậm", bold: true },
    { t: "text", text: "Chữ cao", size: "tall" },
    { t: "text", text: "Chữ to", size: "big" },
    { t: "row", left: "Trái", right: "Phải" },
    { t: "text", text: "Mã QR thử:", align: "center" },
    { t: "qr", data: "https://example.com/in-thu" },
  ];
}

// ───────────────────────────── Dàn chữ ─────────────────────────────

/** Xuống dòng theo từ, từ quá dài thì cắt ngang. */
export function wrapText(text: string, cols: number): string[] {
  const out: string[] = [];
  for (const para of text.normalize("NFC").split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let w = word;
      while (displayLength(w) > cols) {
        if (line) {
          out.push(line);
          line = "";
        }
        const chars = [...w];
        out.push(chars.slice(0, cols).join(""));
        w = chars.slice(cols).join("");
      }
      if (!w) continue;
      if (!line) line = w;
      else if (displayLength(line) + 1 + displayLength(w) <= cols) line += ` ${w}`;
      else {
        out.push(line);
        line = w;
      }
    }
    out.push(line);
  }
  return out;
}

/** Dòng "trái ........ phải"; trái quá dài thì xuống dòng, phải luôn nằm ở dòng cuối. */
export function layoutRow(left: string, right: string, cols: number): string[] {
  const r = right.normalize("NFC");
  const rl = displayLength(r);
  const lines = wrapText(left, cols);
  const last = lines[lines.length - 1] ?? "";
  if (displayLength(last) + 1 + rl <= cols) {
    lines[lines.length - 1] = last + " ".repeat(cols - displayLength(last) - rl) + r;
  } else {
    lines.push(" ".repeat(Math.max(0, cols - rl)) + r);
  }
  return lines;
}

export type EscPosOptions = {
  width: ReceiptWidth;
  encoding: TextEncoding;
  /** Số bảng mã cho ESC t khi dùng cp1258. */
  codePage?: number;
  /** In QR bằng lệnh có sẵn trong máy thay vì ảnh (nhẹ hơn, nhưng máy cũ không hỗ trợ). */
  nativeQr?: boolean;
  cut?: boolean;
  openDrawer?: boolean;
};

/** Mã QR → ảnh rộng bằng khổ giấy, cỡ ~55% bề ngang. */
export function qrBitmap(data: string, width: ReceiptWidth) {
  const qr = QRCode.create(data, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const scale = Math.max(2, Math.floor((PAPER[width].dots * 0.55) / size));
  return qrMatrixToBitmap(qr.modules.data, size, PAPER[width].dots, scale);
}

/** Kết thúc phiếu: đẩy giấy qua dao cắt, cắt, mở két. */
export function finishJob(b: EscPosBuilder, opts: Pick<EscPosOptions, "cut" | "openDrawer">) {
  b.feed(4);
  if (opts.cut !== false) b.cut();
  if (opts.openDrawer) b.openDrawer();
  return b;
}

/** In tài liệu thành lệnh chữ ESC/POS. */
export function renderEscPos(doc: PrintDoc, opts: EscPosOptions): Uint8Array {
  const b = new EscPosBuilder(opts.encoding).init();
  if (opts.encoding === "cp1258") b.codePage(opts.codePage ?? 52);
  const cols = PAPER[opts.width].cols;

  for (const block of doc) {
    switch (block.t) {
      case "text": {
        const size = block.size ?? "normal";
        b.align(block.align ?? "left").bold(!!block.bold).size(size === "big" ? 2 : 1, size === "normal" ? 1 : 2);
        for (const l of wrapText(block.text, colsFor(opts.width, size))) b.line(l);
        break;
      }
      case "row": {
        b.align("left").bold(!!block.bold).size(1, block.size === "tall" ? 2 : 1);
        for (const l of layoutRow(block.left, block.right, cols)) b.line(l);
        break;
      }
      case "hr":
        b.align("left").bold(false).size(1, 1).line("-".repeat(cols));
        break;
      case "qr":
        b.align("center").bold(false).size(1, 1);
        if (opts.nativeQr) b.qrNative(block.data, opts.width === 58 ? 5 : 7).line();
        else b.image(qrBitmap(block.data, opts.width));
        break;
      case "feed":
        b.feed(block.lines);
        break;
    }
  }
  b.align("left").bold(false).size(1, 1);
  return finishJob(b, opts).build();
}
