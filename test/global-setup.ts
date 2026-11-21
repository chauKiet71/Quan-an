import { execSync } from "node:child_process";
import { Client } from "pg";
import { TEST_DATABASE_URL } from "../vitest.config";

/** Tạo database test (nếu chưa có) và chạy migration lên đó. */
export default async function setup() {
  const url = new URL(TEST_DATABASE_URL);
  const dbName = url.pathname.slice(1);
  if (!/^[a-z0-9_]+$/.test(dbName) || !dbName.endsWith("_test")) {
    throw new Error(`Từ chối chạy test trên database "${dbName}" — tên phải kết thúc bằng _test`);
  }
  const admin = new URL(TEST_DATABASE_URL);
  admin.pathname = "/postgres";
  admin.search = "";
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  const exists = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (exists.rowCount === 0) await client.query(`CREATE DATABASE "${dbName}"`);
  await client.end();

  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
