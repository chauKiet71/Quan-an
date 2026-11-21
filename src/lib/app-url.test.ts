import { describe, expect, it } from "vitest";
import { publicBaseUrl } from "./app-url";

const headers = (h: Record<string, string>) => new Headers(h);
const railway = headers({ host: "quan-an-production.up.railway.app", "x-forwarded-proto": "https" });

describe("publicBaseUrl", () => {
  it("dùng APP_URL khi được cấu hình (bỏ dấu / cuối)", () => {
    expect(publicBaseUrl(railway, { NODE_ENV: "production", APP_URL: "https://quan.vn/" })).toBe("https://quan.vn");
  });

  it("production: bỏ qua APP_URL trỏ localhost, lấy domain từ request", () => {
    expect(publicBaseUrl(railway, { NODE_ENV: "production", APP_URL: "http://localhost:3000" })).toBe(
      "https://quan-an-production.up.railway.app",
    );
  });

  it("production không có APP_URL: lấy domain từ request", () => {
    expect(publicBaseUrl(railway, { NODE_ENV: "production" })).toBe("https://quan-an-production.up.railway.app");
  });

  it("ưu tiên x-forwarded-host và lấy giá trị đầu khi có nhiều", () => {
    const h = headers({ host: "internal:8080", "x-forwarded-host": "quan.vn, proxy", "x-forwarded-proto": "https, http" });
    expect(publicBaseUrl(h, { NODE_ENV: "production" })).toBe("https://quan.vn");
  });

  it("production thiếu x-forwarded-proto: mặc định https cho domain thật", () => {
    expect(publicBaseUrl(headers({ host: "quan.vn" }), { NODE_ENV: "production" })).toBe("https://quan.vn");
  });

  it("dev: giữ APP_URL localhost", () => {
    expect(publicBaseUrl(headers({ host: "192.168.1.5:3000" }), { NODE_ENV: "development", APP_URL: "http://localhost:3000" })).toBe(
      "http://localhost:3000",
    );
  });

  it("dev không có APP_URL: http + host của request", () => {
    expect(publicBaseUrl(headers({ host: "192.168.1.5:3000" }), { NODE_ENV: "development" })).toBe("http://192.168.1.5:3000");
  });
});
