import { describe, expect, it } from "vitest";
import {
  compareRange,
  eachDay,
  formatRange,
  matchPreset,
  parseCompare,
  parseRange,
  presetRange,
  rangeLabel,
  rangeLength,
} from "@/lib/date-range";

// 21/11/2026 là thứ Bảy.
const TODAY = "2026-11-21";

describe("presetRange", () => {
  it("tính các mốc theo ngày", () => {
    expect(presetRange("today", TODAY)).toEqual({ from: TODAY, to: TODAY });
    expect(presetRange("yesterday", TODAY)).toEqual({ from: "2026-11-20", to: "2026-11-20" });
    expect(presetRange("last7", TODAY)).toEqual({ from: "2026-11-15", to: TODAY });
    expect(rangeLength(presetRange("last30", TODAY))).toBe(30);
  });

  it("tuần bắt đầu từ thứ Hai", () => {
    expect(presetRange("thisWeek", TODAY)).toEqual({ from: "2026-11-16", to: TODAY });
    expect(presetRange("lastWeek", TODAY)).toEqual({ from: "2026-11-09", to: "2026-11-15" });
    // Chủ nhật vẫn thuộc tuần bắt đầu từ thứ Hai trước đó
    expect(presetRange("thisWeek", "2026-11-22")).toEqual({ from: "2026-11-16", to: "2026-11-22" });
  });

  it("tháng trước xử lý cả chuyển năm", () => {
    expect(presetRange("thisMonth", TODAY)).toEqual({ from: "2026-11-01", to: TODAY });
    expect(presetRange("lastMonth", TODAY)).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(presetRange("lastMonth", "2027-01-05")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });
});

describe("mốc mới và kỳ so sánh", () => {
  it("hôm nay và hôm qua, tối đa", () => {
    expect(presetRange("todayAndYesterday", TODAY)).toEqual({ from: "2026-11-20", to: TODAY });
    expect(rangeLength(presetRange("max", TODAY))).toBe(366);
  });

  it("kỳ trước cùng độ dài, cùng kỳ năm trước", () => {
    expect(compareRange({ from: "2026-11-15", to: TODAY }, "prev")).toEqual({ from: "2026-11-08", to: "2026-11-14" });
    expect(compareRange({ from: TODAY, to: TODAY }, "prev")).toEqual({ from: "2026-11-20", to: "2026-11-20" });
    expect(compareRange({ from: "2028-02-01", to: "2028-02-29" }, "year")).toEqual({ from: "2027-02-01", to: "2027-02-28" });
  });

  it("đọc kiểu so sánh từ URL", () => {
    expect(parseCompare("prev")).toBe("prev");
    expect(parseCompare("abc")).toBeNull();
    expect(parseCompare(undefined)).toBeNull();
  });
});

describe("parseRange", () => {
  it("nhận khoảng hợp lệ", () => {
    expect(parseRange("2026-11-01", "2026-11-10", TODAY, "last14")).toEqual({ from: "2026-11-01", to: "2026-11-10" });
  });

  it("dùng mốc mặc định khi tham số sai", () => {
    const fallback = presetRange("last14", TODAY);
    expect(parseRange(undefined, undefined, TODAY, "last14")).toEqual(fallback);
    expect(parseRange("2026-11-10", "2026-11-01", TODAY, "last14")).toEqual(fallback); // ngược chiều
    expect(parseRange("2026-11-20", "2026-11-25", TODAY, "last14")).toEqual(fallback); // tương lai
    expect(parseRange("2026-02-30", TODAY, TODAY, "last14")).toEqual(fallback); // ngày không tồn tại
    expect(parseRange("2024-01-01", TODAY, TODAY, "last14")).toEqual(fallback); // quá dài
  });
});

describe("hiển thị", () => {
  it("định dạng khoảng ngày gọn", () => {
    expect(formatRange({ from: TODAY, to: TODAY })).toBe("21 Tháng 11, 2026");
    expect(formatRange({ from: "2026-11-15", to: TODAY })).toBe("15 – 21 Tháng 11, 2026");
    expect(formatRange({ from: "2026-10-28", to: "2026-11-03" })).toBe("28 Tháng 10 – 3 Tháng 11, 2026");
    expect(formatRange({ from: "2025-12-30", to: "2026-01-02" })).toBe("30 Tháng 12, 2025 – 2 Tháng 1, 2026");
  });

  it("gắn tên mốc nếu trùng", () => {
    expect(rangeLabel({ from: TODAY, to: TODAY }, TODAY)).toBe("Hôm nay: 21 Tháng 11, 2026");
    expect(rangeLabel({ from: "2026-11-02", to: "2026-11-05" }, TODAY)).toBe("2 – 5 Tháng 11, 2026");
    expect(matchPreset({ from: "2026-11-15", to: TODAY }, TODAY)).toBe("last7");
  });

  it("liệt kê từng ngày", () => {
    expect(eachDay({ from: "2026-10-30", to: "2026-11-02" })).toEqual(["2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02"]);
  });
});
