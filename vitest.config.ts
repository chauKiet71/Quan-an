import path from "node:path";
import { defineConfig } from "vitest/config";

// Test tích hợp chạy trên database riêng `quanan_test` (tự tạo + migrate trong global-setup).
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://quanan:quanan_dev@localhost:5433/quanan_test?schema=public";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "test/empty.ts"),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    globalSetup: ["test/global-setup.ts"],
    env: { DATABASE_URL: TEST_DATABASE_URL, SESSION_SECRET: "test-only-secret-not-used-in-dev" },
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
