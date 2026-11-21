/**
 * Sinh payload VietQR (chuẩn EMVCo / NAPAS 247) để app ngân hàng quét và
 * điền sẵn số tài khoản, số tiền, nội dung chuyển khoản.
 */

export const BANKS: { bin: string; name: string }[] = [
  { bin: "970436", name: "Vietcombank" },
  { bin: "970415", name: "VietinBank" },
  { bin: "970418", name: "BIDV" },
  { bin: "970405", name: "Agribank" },
  { bin: "970407", name: "Techcombank" },
  { bin: "970422", name: "MB Bank" },
  { bin: "970416", name: "ACB" },
  { bin: "970432", name: "VPBank" },
  { bin: "970423", name: "TPBank" },
  { bin: "970403", name: "Sacombank" },
  { bin: "970441", name: "VIB" },
  { bin: "970437", name: "HDBank" },
  { bin: "970443", name: "SHB" },
  { bin: "970448", name: "OCB" },
  { bin: "970426", name: "MSB" },
  { bin: "970440", name: "SeABank" },
  { bin: "970431", name: "Eximbank" },
  { bin: "970449", name: "LPBank" },
];

export function bankName(bin: string | null | undefined) {
  return BANKS.find((b) => b.bin === bin)?.name ?? bin ?? "";
}

function tlv(id: string, value: string) {
  return id + value.length.toString().padStart(2, "0") + value;
}

/** CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) — theo EMVCo. */
export function crc16(input: string) {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i++) {
    crc ^= input.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export type VietQrInput = {
  bankBin: string;
  accountNo: string;
  amount?: number;
  /** Nội dung chuyển khoản — chỉ chữ/số không dấu. */
  addInfo?: string;
};

export function buildVietQrPayload({ bankBin, accountNo, amount, addInfo }: VietQrInput) {
  if (!/^\d{6}$/.test(bankBin)) throw new Error("Mã BIN ngân hàng không hợp lệ");
  if (!/^[0-9A-Za-z]{4,19}$/.test(accountNo)) throw new Error("Số tài khoản không hợp lệ");

  const beneficiary = tlv("00", bankBin) + tlv("01", accountNo);
  const merchantInfo = tlv("00", "A000000727") + tlv("01", beneficiary) + tlv("02", "QRIBFTTA");
  const hasAmount = typeof amount === "number" && amount > 0;

  let payload =
    tlv("00", "01") +
    tlv("01", hasAmount ? "12" : "11") +
    tlv("38", merchantInfo) +
    tlv("53", "704") +
    (hasAmount ? tlv("54", String(Math.round(amount))) : "") +
    tlv("58", "VN");

  const info = addInfo?.replace(/[^0-9A-Za-z ]/g, "").trim().slice(0, 25);
  if (info) payload += tlv("62", tlv("08", info));

  payload += "6304";
  return payload + crc16(payload);
}
