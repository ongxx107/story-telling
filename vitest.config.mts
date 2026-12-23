import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@content$/, replacement: fromRoot("./content/index.ts") },
      { find: /^@content\//, replacement: fromRoot("./content/") },
      { find: /^@\//, replacement: fromRoot("./src/") },
      // `server-only` throws outside a React Server Components build.
      { find: /^server-only$/, replacement: fromRoot("./tests/stubs/server-only.ts") },
    ],
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "tests/unit/**/*.test.ts"],
  },
});
