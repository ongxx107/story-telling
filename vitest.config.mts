import { defineConfig } from "vitest/config";
import { aliases } from "./tests/aliases";

export default defineConfig({
  resolve: { alias: aliases },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts"],
  },
});
