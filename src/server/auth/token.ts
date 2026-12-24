/**
 * The cookie that carries a caregiver session, and how its token is stored.
 * Kept free of `next/headers` and `server-only`, so the proxy can import it as
 * well as the request helpers in session.ts.
 */
import { createHash } from "node:crypto";

export const SESSION_COOKIE = "storyturn_session";

/** Only this hash is stored, so a database dump holds no usable tokens. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
