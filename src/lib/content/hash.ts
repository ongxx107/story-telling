import { createHash } from "node:crypto";

/**
 * Fingerprint of a piece of content. Stored when content is indexed, so the
 * app can tell when content/ has changed since the last `npm run db:seed`.
 */
export function hashContent(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);
}
