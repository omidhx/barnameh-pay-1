// Prisma configuration (replaces deprecated package.json#prisma).
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "node scripts/seed.mjs",
  },
});
