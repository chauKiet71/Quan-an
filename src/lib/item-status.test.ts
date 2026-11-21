import { describe, expect, it } from "vitest";
import { canTransition, sourcesFor } from "./item-status";

describe("trạng thái món", () => {
  it("khách chỉ xóa được món Chờ xác nhận", () => {
    expect(canTransition("PENDING", "CANCELLED", "CUSTOMER")).toBe(true);
    expect(canTransition("PREPARING", "CANCELLED", "CUSTOMER")).toBe(false);
    expect(canTransition("DONE", "CANCELLED", "CUSTOMER")).toBe(false);
    expect(canTransition("PENDING", "PREPARING", "CUSTOMER")).toBe(false);
  });

  it("quán đi tiến: Chờ xác nhận → Đang làm → Đã xong", () => {
    expect(canTransition("PENDING", "PREPARING", "OWNER")).toBe(true);
    expect(canTransition("PREPARING", "DONE", "OWNER")).toBe(true);
    expect(canTransition("PENDING", "DONE", "OWNER")).toBe(false);
    expect(canTransition("DONE", "PREPARING", "OWNER")).toBe(false);
    expect(canTransition("CANCELLED", "PENDING", "OWNER")).toBe(false);
  });

  it("quán hủy được món Chờ xác nhận và Đang làm, không hủy món Đã xong", () => {
    expect(sourcesFor("CANCELLED", "OWNER").sort()).toEqual(["PENDING", "PREPARING"]);
    expect(sourcesFor("CANCELLED", "CUSTOMER")).toEqual(["PENDING"]);
  });
});
