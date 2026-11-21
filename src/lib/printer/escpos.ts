import { encodeText, type TextEncoding } from "./encoding";

/**
 * Bộ tạo lệnh ESC/POS (chuẩn của Epson, được Xprinter, Gprinter, Antech, Bixolon, Sunmi,
 * Star ở chế độ giả lập ESC/POS… hỗ trợ). Chỉ dùng các lệnh phổ biến nhất để máy rẻ cũng chạy.
 */

const ESC = 0x1b;
const GS = 0x1d;
const LF = 0x0a;

export type Align = "left" | "center" | "right";

/** Ảnh đen trắng 1 bit/điểm, mỗi hàng `ceil(width/8)` byte, bit cao = điểm bên trái, 1 = đen. */
export type MonoBitmap = { width: number; height: number; data: Uint8Array };

export class EscPosBuilder {
  private chunks: number[] = [];

  constructor(private encoding: TextEncoding = "ascii") {}

  raw(bytes: ArrayLike<number>) {
    for (let i = 0; i < bytes.length; i++) this.chunks.push(bytes[i]! & 0xff);
    return this;
  }

  /** ESC @ — khởi tạo lại máy in (xóa định dạng cũ). */
  init() {
    return this.raw([ESC, 0x40]);
  }

  /** ESC t n — chọn bảng mã ký tự. Số thứ tự bảng mã khác nhau theo hãng (Epson WPC1258 = 52). */
  codePage(n: number) {
    return this.raw([ESC, 0x74, n]);
  }

  /** ESC a n */
  align(a: Align) {
    return this.raw([ESC, 0x61, a === "center" ? 1 : a === "right" ? 2 : 0]);
  }

  /** ESC E n */
  bold(on: boolean) {
    return this.raw([ESC, 0x45, on ? 1 : 0]);
  }

  /** GS ! n — phóng to chữ, mỗi chiều 1–8 lần. */
  size(width: number, height: number) {
    const w = Math.min(8, Math.max(1, Math.round(width))) - 1;
    const h = Math.min(8, Math.max(1, Math.round(height))) - 1;
    return this.raw([GS, 0x21, (w << 4) | h]);
  }

  text(s: string) {
    return this.raw(encodeText(s, this.encoding));
  }

  line(s = "") {
    return this.text(s).raw([LF]);
  }

  /** ESC d n — đẩy giấy n dòng. */
  feed(lines = 1) {
    return this.raw([ESC, 0x64, Math.min(255, Math.max(0, lines))]);
  }

  /** GS V 66 n — đẩy giấy n điểm rồi cắt một phần (máy không có dao cắt sẽ bỏ qua). */
  cut(feedDots = 0) {
    return this.raw([GS, 0x56, 0x42, Math.min(255, Math.max(0, feedDots))]);
  }

  /** ESC p 0 t1 t2 — mở két tiền nối vào máy in. */
  openDrawer() {
    return this.raw([ESC, 0x70, 0x00, 0x19, 0xfa]);
  }

  /**
   * GS v 0 — in ảnh raster. Cắt thành từng dải để máy có bộ đệm nhỏ (58mm giá rẻ,
   * Bluetooth) không bị tràn.
   */
  image(bmp: MonoBitmap, bandHeight = 128) {
    const bytesPerRow = Math.ceil(bmp.width / 8);
    if (bmp.data.length < bytesPerRow * bmp.height) throw new Error("Ảnh thiếu dữ liệu");
    for (let y = 0; y < bmp.height; y += bandHeight) {
      const h = Math.min(bandHeight, bmp.height - y);
      this.raw([GS, 0x76, 0x30, 0x00, bytesPerRow & 0xff, bytesPerRow >> 8, h & 0xff, h >> 8]);
      this.raw(bmp.data.subarray(y * bytesPerRow, (y + h) * bytesPerRow));
    }
    return this;
  }

  /** Mã QR dựng sẵn trong máy (GS ( k, model 2). Máy 58mm đời cũ có thể không hỗ trợ — khi đó in QR dạng ảnh. */
  qrNative(data: string, moduleSize = 6) {
    const bytes = new TextEncoder().encode(data);
    const len = bytes.length + 3;
    return this.raw([GS, 0x28, 0x6b, 4, 0, 0x31, 0x41, 0x32, 0x00]) // model 2
      .raw([GS, 0x28, 0x6b, 3, 0, 0x31, 0x43, Math.min(16, Math.max(1, moduleSize))])
      .raw([GS, 0x28, 0x6b, 3, 0, 0x31, 0x45, 0x31]) // sửa lỗi mức M
      .raw([GS, 0x28, 0x6b, len & 0xff, len >> 8, 0x31, 0x50, 0x30])
      .raw(bytes)
      .raw([GS, 0x28, 0x6b, 3, 0, 0x31, 0x51, 0x30]);
  }

  build(): Uint8Array {
    return Uint8Array.from(this.chunks);
  }
}

/** Đóng gói ảnh RGBA (từ canvas) thành ảnh 1 bit; điểm tối hơn ngưỡng thành đen. */
export function packMonochrome(rgba: ArrayLike<number>, width: number, height: number, threshold = 160): MonoBitmap {
  const bytesPerRow = Math.ceil(width / 8);
  const data = new Uint8Array(bytesPerRow * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = rgba[i + 3]! / 255;
      // Nền trong suốt coi như giấy trắng.
      const lum = (0.299 * rgba[i]! + 0.587 * rgba[i + 1]! + 0.114 * rgba[i + 2]!) * a + 255 * (1 - a);
      if (lum < threshold) data[y * bytesPerRow + (x >> 3)]! |= 0x80 >> (x & 7);
    }
  }
  return { width, height, data };
}

/** Vẽ ma trận QR (size×size, 1 = đen) thành ảnh rộng `width` điểm, căn giữa, mỗi ô `scale` điểm. */
export function qrMatrixToBitmap(modules: ArrayLike<number>, size: number, width: number, scale: number): MonoBitmap {
  const quiet = 2 * scale;
  const qrPx = size * scale;
  const height = qrPx + quiet * 2;
  const bytesPerRow = Math.ceil(width / 8);
  const data = new Uint8Array(bytesPerRow * height);
  const left = Math.max(0, Math.floor((width - qrPx) / 2));
  for (let my = 0; my < size; my++) {
    for (let mx = 0; mx < size; mx++) {
      if (!modules[my * size + mx]) continue;
      for (let dy = 0; dy < scale; dy++) {
        const y = quiet + my * scale + dy;
        for (let dx = 0; dx < scale; dx++) {
          const x = left + mx * scale + dx;
          if (x < width) data[y * bytesPerRow + (x >> 3)]! |= 0x80 >> (x & 7);
        }
      }
    }
  }
  return { width, height, data };
}
