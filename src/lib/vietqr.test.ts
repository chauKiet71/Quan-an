import { describe, expect, it } from "vitest";
import { buildVietQrPayload, crc16 } from "./vietqr";

/** Tách chuỗi TLV của EMVCo thành map id → value. */
function parseTlv(s: string) {
  const out: Record<string, string> = {};
  let i = 0;
  while (i < s.length) {
    const id = s.slice(i, i + 2);
    const len = Number(s.slice(i + 2, i + 4));
    out[id] = s.slice(i + 4, i + 4 + len);
    i += 4 + len;
  }
  return out;
}

describe("crc16", () => {
  it("khớp giá trị kiểm tra chuẩn CRC-16/CCITT-FALSE", () => {
    expect(crc16("123456789")).toBe("29B1");
  });
});

describe("buildVietQrPayload", () => {
  const payload = buildVietQrPayload({ bankBin: "970436", accountNo: "0123456789", amount: 92000, addInfo: "QA7K2M9P" });
  const top = parseTlv(payload);

  it("có đủ các trường bắt buộc", () => {
    expect(top["00"]).toBe("01");
    expect(top["01"]).toBe("12"); // QR động vì có số tiền
    expect(top["53"]).toBe("704"); // VND
    expect(top["54"]).toBe("92000");
    expect(top["58"]).toBe("VN");
  });

  it("thông tin người nhận theo NAPAS", () => {
    const m = parseTlv(top["38"]);
    expect(m["00"]).toBe("A000000727");
    expect(m["02"]).toBe("QRIBFTTA");
    const b = parseTlv(m["01"]);
    expect(b).toEqual({ "00": "970436", "01": "0123456789" });
  });

  it("nội dung chuyển khoản là mã hóa đơn", () => {
    expect(parseTlv(top["62"])["08"]).toBe("QA7K2M9P");
  });

  it("CRC cuối chuỗi đúng", () => {
    expect(payload.slice(-8, -4)).toBe("6304");
    expect(payload.slice(-4)).toBe(crc16(payload.slice(0, -4)));
  });

  it("bỏ ký tự đặc biệt/dấu trong nội dung", () => {
    const p = parseTlv(buildVietQrPayload({ bankBin: "970436", accountNo: "123456", addInfo: "Bàn #3 trả" }));
    expect(parseTlv(p["62"])["08"]).toBe("Bn 3 tr");
    expect(p["01"]).toBe("11"); // không có số tiền → QR tĩnh
  });

  it("từ chối BIN/số tài khoản sai định dạng", () => {
    expect(() => buildVietQrPayload({ bankBin: "123", accountNo: "0123" })).toThrow();
    expect(() => buildVietQrPayload({ bankBin: "970436", accountNo: "01-23" })).toThrow();
  });
});
