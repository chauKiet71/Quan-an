/**
 * Mã hóa chữ tiếng Việt cho máy in nhiệt ESC/POS.
 *
 * - `ascii`  : bỏ dấu ("Phở bò" → "Pho bo"). Máy nào cũng in được.
 * - `cp1258` : bảng mã Windows-1258 (WPC1258). Máy phải có bảng mã này (Epson: ESC t 52).
 *              CP1258 không có đủ chữ dựng sẵn: dấu thanh được ghép bằng ký tự dấu rời
 *              (ví dụ "ấ" = "â" + dấu sắc rời), máy tốt sẽ in chồng dấu lên chữ.
 */

export type TextEncoding = "ascii" | "cp1258";

/** Windows-1258, byte 0x80–0x9F (null = không dùng). */
const CP1258_80_9F: (number | null)[] = [
  0x20ac, null, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, null, 0x2039, 0x0152, null, null, null,
  null, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x02dc, 0x2122, null, 0x203a, 0x0153, null, null, 0x0178,
];

/** Windows-1258, byte 0xA0–0xFF: giống Latin-1 trừ các vị trí dành cho tiếng Việt. */
const CP1258_OVERRIDES: Record<number, number> = {
  0xc3: 0x0102, // Ă
  0xcc: 0x0300, // dấu huyền rời
  0xd0: 0x0110, // Đ
  0xd2: 0x0309, // dấu hỏi rời
  0xd5: 0x01a0, // Ơ
  0xdd: 0x01af, // Ư
  0xde: 0x0303, // dấu ngã rời
  0xe3: 0x0103, // ă
  0xec: 0x0301, // dấu sắc rời
  0xf0: 0x0111, // đ
  0xf2: 0x0323, // dấu nặng rời
  0xf5: 0x01a1, // ơ
  0xfd: 0x01b0, // ư
  0xfe: 0x20ab, // ₫
};

const CP1258_MAP: Map<string, number> = (() => {
  const m = new Map<string, number>();
  for (let b = 0; b < 0x80; b++) m.set(String.fromCharCode(b), b);
  CP1258_80_9F.forEach((cp, i) => {
    if (cp !== null) m.set(String.fromCodePoint(cp), 0x80 + i);
  });
  for (let b = 0xa0; b <= 0xff; b++) m.set(String.fromCodePoint(CP1258_OVERRIDES[b] ?? b), b);
  return m;
})();

/** Ký tự hay gặp trong dữ liệu (giá tiền, ghi chú) mà máy in không cần/không có. */
const REPLACE: Record<string, string> = {
  " ": " ",
  " ": " ",
  " ": " ",
  "–": "-",
  "—": "-",
  "·": "-",
  "•": "-",
  "‘": "'",
  "’": "'",
  "“": '"',
  "”": '"',
  "…": "...",
};

/** Bỏ dấu tiếng Việt, giữ nguyên chữ cái (đ → d, Đ → D, ₫ → d). */
export function stripVietnamese(text: string): string {
  let out = "";
  for (const ch of text.normalize("NFD")) {
    if (/\p{M}/u.test(ch)) continue;
    if (ch === "đ" || ch === "₫") out += "d";
    else if (ch === "Đ") out += "D";
    else out += REPLACE[ch] ?? ch;
  }
  return out;
}

function encodeAscii(text: string): number[] {
  const bytes: number[] = [];
  for (const ch of stripVietnamese(text)) {
    const c = ch.codePointAt(0)!;
    bytes.push((c >= 0x20 && c < 0x7f) || c === 0x0a ? c : 0x3f);
  }
  return bytes;
}

function encodeCp1258(text: string): number[] {
  const bytes: number[] = [];
  // Tách theo cụm "chữ gốc + các dấu". Ghép dấu vào chữ gốc khi bảng mã có chữ dựng sẵn
  // (a + ˆ → â), dấu còn lại in thành ký tự dấu rời (CP1258 có sẵn 5 dấu thanh rời).
  const clusters = text.normalize("NFD").match(/\P{M}\p{M}*|\p{M}+/gu) ?? [];
  for (const cluster of clusters) {
    const whole = cluster.normalize("NFC");
    const direct = CP1258_MAP.get(REPLACE[whole] ?? whole);
    if (direct !== undefined) {
      bytes.push(direct);
      continue;
    }
    const [base, ...marks] = [...cluster];
    let head = REPLACE[base!] ?? base!;
    const loose: string[] = [];
    for (const mark of marks) {
      const composed = (head + mark).normalize("NFC");
      if (loose.length === 0 && [...composed].length === 1 && CP1258_MAP.has(composed)) head = composed;
      else loose.push(mark);
    }
    const headByte = CP1258_MAP.get(head);
    if (headByte === undefined) {
      // Ký tự ngoài bảng mã (emoji, chữ Hán…) → bỏ dấu cho đọc được thay vì in rác.
      bytes.push(...encodeAscii(cluster));
      continue;
    }
    bytes.push(headByte);
    for (const mark of loose) {
      const b = CP1258_MAP.get(mark);
      if (b !== undefined) bytes.push(b);
    }
  }
  return bytes;
}

export function encodeText(text: string, encoding: TextEncoding): Uint8Array {
  return Uint8Array.from(encoding === "cp1258" ? encodeCp1258(text) : encodeAscii(text));
}

/** Số cột chữ chiếm khi in (dấu rời được in chồng lên chữ nên không chiếm cột). */
export function displayLength(text: string): number {
  return [...text.normalize("NFC")].length;
}
