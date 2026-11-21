import { describe, expect, it } from "vitest";
import { isDayKey, reconcile, shiftDay, vnDayKey, vnDayRange } from "./reconcile";

const base = { openingFloat: 1_000_000, cashSales: 2_500_000, cashExpenses: 200_000, transferSales: 3_000_000 };

describe("reconcile", () => {
  it("két đủ tiền, chuyển khoản đủ → khớp", () => {
    const r = reconcile({ ...base, countedCash: 3_300_000, bankReceived: 3_000_000 });
    expect(r.expectedCash).toBe(3_300_000);
    expect(r.cashState).toBe("MATCH");
    expect(r.transferState).toBe("MATCH");
    expect(r.loss).toBe(0);
    expect(r.totalSales).toBe(5_500_000);
    // Giữ lại 1tr tiền thối cho mai, nộp phần còn lại
    expect(r.handover).toBe(2_300_000);
  });

  it("thiếu tiền mặt + dư chuyển khoản → không bù trừ, vẫn báo thất thoát", () => {
    const r = reconcile({ ...base, countedCash: 3_250_000, bankReceived: 3_100_000 });
    expect(r.cashDiff).toBe(-50_000);
    expect(r.cashState).toBe("SHORT");
    expect(r.transferDiff).toBe(100_000);
    expect(r.transferState).toBe("OVER");
    expect(r.loss).toBe(-50_000);
  });

  it("tiền thối cho ngày mai khác đầu ngày", () => {
    const r = reconcile({ ...base, countedCash: 3_300_000, bankReceived: 3_000_000, nextFloat: 500_000 });
    expect(r.handover).toBe(2_800_000);
  });
});

describe("ngày theo giờ Việt Nam", () => {
  it("00:30 sáng giờ VN vẫn là ngày mới dù UTC còn ngày cũ", () => {
    expect(vnDayKey(new Date("2026-11-14T17:30:00Z"))).toBe("2026-11-15");
  });
  it("khoảng [start, end) của ngày", () => {
    const { start, end } = vnDayRange("2026-11-15");
    expect(start.toISOString()).toBe("2026-11-14T17:00:00.000Z");
    expect(end.toISOString()).toBe("2026-11-15T17:00:00.000Z");
  });
  it("kiểm tra & dịch ngày", () => {
    expect(isDayKey("2026-02-30")).toBe(false);
    expect(isDayKey("2026-11-15")).toBe(true);
    expect(shiftDay("2026-03-01", -1)).toBe("2026-02-28");
  });
});
