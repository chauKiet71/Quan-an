import { randomBytes, randomInt } from "node:crypto";

// Bỏ các ký tự dễ nhầm (0/O, 1/I/L) để khách đọc mã hóa đơn cho dễ.
const READABLE = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function billCode(length = 8) {
  let out = "";
  for (let i = 0; i < length; i++) out += READABLE[randomInt(READABLE.length)];
  return out;
}

/** Token không đoán được, dùng cho QR bàn và cookie khách vãng lai. */
export function secureToken(bytes = 18) {
  return randomBytes(bytes).toString("base64url");
}
