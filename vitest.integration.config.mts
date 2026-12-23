import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { aliases } from "./tests/aliases";

// Integration tests talk to a real PostgreSQL that was migrated and seeded:
//   npm run db:setup && npm run test:integration
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  resolve: { alias: aliases },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
