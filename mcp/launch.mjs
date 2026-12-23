#!/usr/bin/env node
/**
 * Starts the MCP server from any working directory:
 *
 *   node /path/to/storyturn/mcp/launch.mjs
 *
 * An MCP client runs a server from wherever it likes, but the TypeScript path
 * aliases, the .env file and the model cache are all found relative to the
 * project. So this moves there first, and only then loads TypeScript support
 * and the server itself.
 */
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));

const [esm, cjs] = await Promise.all([import("tsx/esm/api"), import("tsx/cjs/api")]);
cjs.register();
esm.register();

await import("./server.ts");
