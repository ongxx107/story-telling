import { fileURLToPath } from "node:url";

const fromRoot = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));

/** The path aliases of tsconfig.json, for Vitest. */
export const aliases = [
  { find: /^@content$/, replacement: fromRoot("content/index.ts") },
  { find: /^@content\//, replacement: fromRoot("content/") },
  { find: /^@\//, replacement: fromRoot("src/") },
  // `server-only` throws outside a React Server Components build.
  { find: /^server-only$/, replacement: fromRoot("tests/stubs/server-only.ts") },
];
