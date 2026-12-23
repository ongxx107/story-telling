// Scripts run outside Next.js, which would otherwise load .env for us.
// Import this file first. A missing .env is fine: every setting has a default.
import { existsSync } from "node:fs";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}
