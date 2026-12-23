import { NextResponse, type NextRequest } from "next/server";

/**
 * An early, optimistic redirect: without a session cookie there is no point in
 * rendering the caregiver area. This is a convenience, not the access check.
 * Every page, action and route handler verifies the session against the
 * database itself. The cookie name is repeated here because the proxy must
 * not import server modules.
 */
const SESSION_COOKIE = "storyturn_session";

export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = { matcher: ["/dashboard/:path*", "/play/:path*"] };
