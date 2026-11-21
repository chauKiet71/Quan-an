import { describe, expect, it } from "vitest";
import { billTotal, priceCart, priceLine, PricingError, type PricingMenuItem } from "./pricing";

const tea: PricingMenuItem = {
  id: "tea",
  name: "Trà sữa",
  price: 35000,
  available: true,
  optionGroups: [
    {
      id: "size",
      name: "Size",
      minSelect: 1,
      maxSelect: 1,
      options: [
        { id: "m", name: "M", priceDelta: 0 },
        { id: "l", name: "L", priceDelta: 6000 },
      ],
    },
    {
      id: "top",
      name: "Topping",
      minSelect: 0,
      maxSelect: 2,
      options: [
        { id: "tc", name: "Trân châu", priceDelta: 5000 },
        { id: "pm", name: "Phô mai", priceDelta: 7000 },
        { id: "pd", name: "Pudding", priceDelta: 6000 },
      ],
    },
  ],
};

describe("priceLine", () => {
  it("cộng giá tùy chọn vào giá gốc", () => {
    const p = priceLine(tea, { menuItemId: "tea", quantity: 2, optionIds: ["l", "tc", "pm"] });
    expect(p.unitPrice).toBe(35000 + 6000 + 5000 + 7000);
    expect(p.selectedOptions.map((o) => o.option)).toEqual(["L", "Trân châu", "Phô mai"]);
  });

  it("bắt buộc chọn nhóm có minSelect", () => {
    expect(() => priceLine(tea, { menuItemId: "tea", quantity: 1, optionIds: [] })).toThrow(/Size/);
  });

  it("chặn chọn quá maxSelect", () => {
    expect(() => priceLine(tea, { menuItemId: "tea", quantity: 1, optionIds: ["m", "tc", "pm", "pd"] })).toThrow(PricingError);
  });

  it("chặn option không thuộc món (giả mạo id)", () => {
    expect(() => priceLine(tea, { menuItemId: "tea", quantity: 1, optionIds: ["m", "other-item-option"] })).toThrow(/không hợp lệ/);
  });

  it.each([0, -1, 1.5, 51])("chặn số lượng không hợp lệ: %s", (q) => {
    expect(() => priceLine(tea, { menuItemId: "tea", quantity: q, optionIds: ["m"] })).toThrow(/Số lượng/);
  });

  it("chặn món đã hết hoặc không tồn tại", () => {
    expect(() => priceLine({ ...tea, available: false }, { menuItemId: "tea", quantity: 1, optionIds: ["m"] })).toThrow(/hết/);
    expect(() => priceLine(undefined, { menuItemId: "x", quantity: 1, optionIds: [] })).toThrow(/không còn/);
  });

  it("cắt ghi chú quá dài và bỏ ghi chú rỗng", () => {
    expect(priceLine(tea, { menuItemId: "tea", quantity: 1, optionIds: ["m"], note: "   " }).note).toBeNull();
    expect(priceLine(tea, { menuItemId: "tea", quantity: 1, optionIds: ["m"], note: "a".repeat(500) }).note).toHaveLength(200);
  });
});

describe("priceCart", () => {
  it("giỏ rỗng bị từ chối", () => {
    expect(() => priceCart([tea], [])).toThrow(/trống/);
  });
});

describe("billTotal", () => {
  it("không tính món đã hủy", () => {
    expect(
      billTotal([
        { unitPrice: 10000, quantity: 2, status: "PENDING" },
        { unitPrice: 5000, quantity: 1, status: "CANCELLED" },
        { unitPrice: 7000, quantity: 1, status: "DONE" },
      ]),
    ).toBe(27000);
  });
});
