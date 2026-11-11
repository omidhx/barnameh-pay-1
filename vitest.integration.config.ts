import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

dotenv.config({ path: ".env" });
dotenv.config({ path: ".env.test" });

// Integration tests run against REAL PostgreSQL (never SQLite/mocks — tests/AGENTS.md).
// Local: docker compose up -d db  |  CI: postgres service container.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    fileParallelism: false, // tests share one database — serialize files
    testTimeout: 30_000,
    reporters: "default",
  },
});
