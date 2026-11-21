import "dotenv/config";
import { defineConfig } from "prisma/config";
import { directDatabaseUrl } from "./src/lib/db-url";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // CLI (migrate, db seed, studio) dùng kết nối DIRECT: migration cần advisory lock,
    // mà pooler PgBouncer của Neon (transaction mode) không hỗ trợ.
    url: directDatabaseUrl(),
  },
});
