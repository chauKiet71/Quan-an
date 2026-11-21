import { describe, expect, it } from "vitest";
import { groupReceiptLines, parseReceiptWidth, type ReceiptSourceItem } from "./receipt";

const item = (over: Partial<ReceiptSourceItem> = {}): ReceiptSourceItem => ({
  name: "Trà sữa",
  unitPrice: 35000,
  quantity: 1,
  options: ["M", "100%"],
  note: null,
  status: "DONE",
  ...over,
});

describe("groupReceiptLines", () => {
  it("gộp món giống hệt nhau ở nhiều đợt", () => {
    const lines = groupReceiptLines([item(), item({ quantity: 2, status: "PENDING" })]);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ quantity: 3, amount: 105000 });
  });

  it("không gộp khi khác tùy chọn, giá hoặc ghi chú", () => {
    const lines = groupReceiptLines([item(), item({ options: ["L", "100%"], unitPrice: 41000 }), item({ note: "ít đá" })]);
    expect(lines).toHaveLength(3);
  });

  it("bỏ món đã hủy", () => {
    const lines = groupReceiptLines([item(), item({ name: "Khoai tây", status: "CANCELLED" })]);
    expect(lines.map((l) => l.name)).toEqual(["Trà sữa"]);
  });
});

describe("parseReceiptWidth", () => {
  it("chỉ nhận 58 hoặc 80, mặc định 80", () => {
    expect(parseReceiptWidth("58")).toBe(58);
    expect(parseReceiptWidth("80")).toBe(80);
    expect(parseReceiptWidth("100")).toBe(80);
    expect(parseReceiptWidth(undefined)).toBe(80);
  });
});
