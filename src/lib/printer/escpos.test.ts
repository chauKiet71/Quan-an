import { describe, expect, it } from "vitest";
import { encodeText, stripVietnamese } from "./encoding";
import { EscPosBuilder, packMonochrome, qrMatrixToBitmap } from "./escpos";
import { kitchenTicketDoc, layoutRow, receiptDoc, renderEscPos, wrapText, type ReceiptJob } from "./document";

const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join(" ");
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** Tìm vị trí dãy con trong mảng byte. */
const indexOf = (hay: Uint8Array, needle: number[]) => {
  outer: for (let i = 0; i <= hay.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) if (hay[i + j] !== needle[j]) continue outer;
    return i;
  }
  return -1;
};

describe("stripVietnamese / ascii", () => {
  it("bỏ dấu nhưng giữ chữ", () => {
    expect(stripVietnamese("Phở bò tái — Đường Lê Lợi")).toBe("Pho bo tai - Duong Le Loi");
    expect(stripVietnamese("120.000₫")).toBe("120.000d");
  });

  it("ký tự ngoài ASCII thành ?", () => {
    const out = [...encodeText("Cà phê 😀", "ascii")];
    expect(out.slice(0, 7)).toEqual(ascii("Ca phe "));
    expect(out.slice(7).every((b) => b === 0x3f)).toBe(true);
  });
});

describe("encodeText cp1258", () => {
  it("chữ dựng sẵn trong bảng mã", () => {
    expect(hex(encodeText("đĐăâêôơư₫", "cp1258"))).toBe("f0 d0 e3 e2 ea f4 f5 fd fe");
    expect(hex(encodeText("àáèéíóú", "cp1258"))).toBe("e0 e1 e8 e9 ed f3 fa");
  });

  it("dấu thanh không có sẵn thì ghép dấu rời", () => {
    // ấ = â + sắc, ạ = a + nặng, ở = ơ + hỏi, ữ = ư + ngã, ầ = â + huyền
    expect(hex(encodeText("ấạởữầ", "cp1258"))).toBe("e2 ec 61 f2 f5 d2 fd de e2 cc");
  });

  it("chuỗi dựng sẵn (NFC) hay tách dấu (NFD) cho cùng kết quả", () => {
    const s = "Phở bò tái";
    expect(hex(encodeText(s.normalize("NFD"), "cp1258"))).toBe(hex(encodeText(s.normalize("NFC"), "cp1258")));
    expect(hex(encodeText("Phở", "cp1258"))).toBe("50 68 f5 d2");
  });

  it("ký tự ngoài bảng mã thì không in rác", () => {
    expect([...encodeText("😀", "cp1258")].every((b) => b === 0x3f)).toBe(true);
  });
});

describe("EscPosBuilder", () => {
  it("các lệnh cơ bản", () => {
    const out = new EscPosBuilder().init().codePage(52).align("center").bold(true).size(2, 2).line("Hi").feed(3).cut().openDrawer().build();
    expect(hex(out)).toBe("1b 40 1b 74 34 1b 61 01 1b 45 01 1d 21 11 48 69 0a 1b 64 03 1d 56 42 00 1b 70 00 19 fa");
  });

  it("cỡ chữ bị giới hạn 1–8", () => {
    expect(hex(new EscPosBuilder().size(0, 20).build())).toBe("1d 21 07");
    expect(hex(new EscPosBuilder().size(1, 2).build())).toBe("1d 21 01");
  });

  it("in chữ theo bảng mã đã chọn", () => {
    expect(hex(new EscPosBuilder("cp1258").text("đ").build())).toBe("f0");
    expect(hex(new EscPosBuilder("ascii").text("đ").build())).toBe("64");
  });

  it("ảnh raster GS v 0, chia dải", () => {
    const bmp = { width: 10, height: 3, data: new Uint8Array([0xff, 0xc0, 0x00, 0x00, 0x80, 0x40]) };
    const out = new EscPosBuilder().image(bmp, 2).build();
    // dải 1: 2 hàng × 2 byte, dải 2: 1 hàng
    expect(hex(out)).toBe("1d 76 30 00 02 00 02 00 ff c0 00 00 1d 76 30 00 02 00 01 00 80 40");
  });

  it("ảnh thiếu dữ liệu thì báo lỗi", () => {
    expect(() => new EscPosBuilder().image({ width: 16, height: 2, data: new Uint8Array(3) })).toThrow();
  });

  it("QR dựng sẵn trong máy (GS ( k)", () => {
    const out = new EscPosBuilder().qrNative("AB", 6).build();
    expect(hex(out)).toBe(
      [
        "1d 28 6b 04 00 31 41 32 00",
        "1d 28 6b 03 00 31 43 06",
        "1d 28 6b 03 00 31 45 31",
        "1d 28 6b 05 00 31 50 30 41 42",
        "1d 28 6b 03 00 31 51 30",
      ].join(" "),
    );
  });
});

describe("packMonochrome", () => {
  it("điểm tối thành bit 1, nền trong suốt là trắng", () => {
    const px = (v: number, a = 255) => [v, v, v, a];
    // đen, trắng, đen, trong suốt, trắng ×4, đen
    const rgba = [...px(0), ...px(255), ...px(10), ...px(0, 0), ...px(255), ...px(255), ...px(255), ...px(255), ...px(0)];
    const bmp = packMonochrome(rgba, 9, 1);
    expect([...bmp.data]).toEqual([0b1010_0000, 0b1000_0000]);
  });
});

describe("qrMatrixToBitmap", () => {
  it("phóng to và căn giữa", () => {
    const bmp = qrMatrixToBitmap([1, 0, 0, 1], 2, 16, 2);
    // vùng trắng 4 điểm trên/dưới → cao 4 + 8 = 12; QR rộng 4 điểm, lề trái 6
    expect(bmp.height).toBe(12);
    const row = (y: number) => [...bmp.data.subarray(y * 2, y * 2 + 2)];
    expect(row(0)).toEqual([0, 0]);
    expect(row(4)).toEqual([0b0000_0011, 0]); // ô (0,0) đen ở x = 6..7
    expect(row(6)).toEqual([0, 0b1100_0000]); // ô (1,1) đen ở x = 8..9
  });
});

describe("dàn chữ", () => {
  it("xuống dòng theo từ, cắt từ quá dài", () => {
    expect(wrapText("Cơm tấm sườn bì chả", 10)).toEqual(["Cơm tấm", "sườn bì", "chả"]);
    expect(wrapText("ABCDEFGHIJKL", 5)).toEqual(["ABCDE", "FGHIJ", "KL"]);
    expect(wrapText("", 5)).toEqual([""]);
  });

  it("dòng trái/phải đúng số cột", () => {
    expect(layoutRow("Tổng", "50.000đ", 20)).toEqual(["Tổng         50.000đ"]);
    expect(layoutRow("Một món có tên rất dài", "9đ", 12)).toEqual(["Một món có", "tên rất dài", "          9đ"]);
  });
});

const job: ReceiptJob = {
  restaurant: { name: "Quán Ngon", address: "12 Lê Lợi", phone: "0909" },
  tableName: "Bàn 5",
  billCode: "AB12",
  status: "OPEN",
  paymentMethod: null,
  cashTendered: null,
  openedAt: "10:00 18/11/2026",
  printedAt: "10:30 18/11/2026",
  lines: [{ name: "Phở bò", options: ["Tái"], note: null, unitPrice: 50000, quantity: 2, amount: 100000 }],
  total: 100000,
  qr: { payload: "000201010212", bankName: "VCB", accountNo: "123", accountName: "NGUYEN VAN A" },
};

describe("renderEscPos", () => {
  it("hóa đơn: khởi tạo, bảng mã, nội dung, QR ảnh, cắt giấy", () => {
    const out = renderEscPos(receiptDoc(job), { width: 80, encoding: "cp1258", codePage: 52 });
    expect(hex(out.subarray(0, 5))).toBe("1b 40 1b 74 34");
    expect(indexOf(out, [...encodeText("QUÁN NGON", "cp1258")])).toBeGreaterThan(0);
    expect(indexOf(out, [0x1d, 0x76, 0x30, 0x00, 72, 0])).toBeGreaterThan(0); // ảnh rộng 576 điểm = 72 byte
    expect(hex(out.subarray(out.length - 4))).toBe("1d 56 42 00");
  });

  it("khổ 58mm: kẻ ngang 32 cột, không gửi ESC t khi bỏ dấu, không cắt khi tắt", () => {
    const out = renderEscPos([{ t: "hr" }], { width: 58, encoding: "ascii", cut: false });
    expect(indexOf(out, [0x1b, 0x74])).toBe(-1);
    expect(indexOf(out, [...ascii("-".repeat(32)), 0x0a])).toBeGreaterThan(0);
    expect(indexOf(out, ascii("-".repeat(33)))).toBe(-1);
    expect(indexOf(out, [0x1d, 0x56])).toBe(-1);
  });

  it("QR dựng sẵn và mở két khi được chọn", () => {
    const out = renderEscPos([{ t: "qr", data: "X" }], { width: 58, encoding: "ascii", nativeQr: true, openDrawer: true });
    expect(indexOf(out, [0x1d, 0x28, 0x6b])).toBeGreaterThan(0);
    expect(indexOf(out, [0x1b, 0x70, 0x00])).toBeGreaterThan(0);
  });

  it("phiếu bếp có tên bàn, món và ghi chú", () => {
    const doc = kitchenTicketDoc({
      tableName: "Bàn 2",
      billCode: "X1",
      seq: 3,
      createdAt: "10:05",
      note: "Ít cay",
      items: [{ name: "Bún chả", quantity: 2, options: [], note: "không hành" }],
    });
    const out = renderEscPos(doc, { width: 58, encoding: "ascii" });
    for (const s of ["Ban 2", "2 x Bun cha", ">> khong hanh", "Ghi chu: It cay"]) {
      expect(indexOf(out, ascii(s))).toBeGreaterThan(0);
    }
  });
});
