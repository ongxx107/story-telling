/** Helpers shared by the JSON route handlers. */
import "server-only";
import { getCurrentCaregiver, type Caregiver } from "./auth/session";
import { PlayError, type PlayErrorCode } from "./play";

export function jsonError(status: number, code: string, message: string): Response {
  return Response.json({ error: { code, message } }, { status });
}

/**
 * Rejects requests that a page on another origin made the browser send.
 * The session cookie is SameSite=Lax, which already keeps it out of such
 * requests; this is a second, independent check.
 */
function crossOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

/** Runs a handler for the signed-in caregiver, or answers 401 / 403. */
export async function withCaregiver(
  request: Request,
  handler: (caregiver: Caregiver) => Promise<Response>,
): Promise<Response> {
  if (request.method !== "GET" && crossOrigin(request)) return jsonError(403, "cross-origin", "Request refused.");
  const caregiver = await getCurrentCaregiver();
  if (!caregiver) return jsonError(401, "signed-out", "Please log in again.");
  return handler(caregiver);
}

const PLAY_STATUS: Record<PlayErrorCode, number> = {
  "not-found": 404,
  "daily-limit": 409,
  "voice-disabled": 403,
  "bad-input": 400,
  "not-indexed": 503,
};

export function playErrorResponse(error: unknown): Response {
  if (error instanceof PlayError) return jsonError(PLAY_STATUS[error.code], error.code, error.message);
  throw error;
}
