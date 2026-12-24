import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { isUuid, ownedResource } from "@/lib/owned-routes";
import { SESSION_COOKIE } from "@/server/auth/token";
import { checkOwnership } from "@/server/ownership";

/**
 * Two early answers for the caregiver area and the player, given before a page
 * renders:
 *
 * 1. Without a session cookie there is no point in rendering, so the visitor
 *    is redirected to the login.
 * 2. A page about one profile or one play session answers 404 when its id is
 *    malformed, unknown or belongs to another account. With Cache Components a
 *    page has already begun a 200 response by the time it can find that out,
 *    so the status has to be decided here. It is one indexed query.
 *
 * Both are conveniences, not the access check. Every page, action and route
 * handler verifies the session and the owner against the database itself, and
 * when the lookup here fails, the request simply goes on to the page.
 *
 * Link prefetches do not run the proxy at all (see the matcher below). A page
 * with a few profiles prefetches a dozen links, and none of them needs a status
 * code or a query. A prefetch gets the prerendered shell, which holds no
 * account data. The request that follows a click runs the proxy as usual.
 */
export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.redirect(new URL("/login", request.url));

  const resource = ownedResource(request.nextUrl.pathname);
  if (!resource) return NextResponse.next();
  if (!isUuid(resource.id)) return notFound(request);

  try {
    // "signed-out" goes on as well: the page redirects a stale cookie to the login.
    if ((await checkOwnership(getDb(), token, resource)) === "not-owned") return notFound(request);
  } catch {
    // The database did not answer. The page will say so.
  }
  return NextResponse.next();
}

/** No route matches this path, so Next.js renders app/not-found.tsx with a 404 status. */
const NOT_FOUND_PATH = "/_not-found";

function notFound(request: NextRequest) {
  return NextResponse.rewrite(new URL(NOT_FOUND_PATH, request.url));
}

// Next.js reads this at build time, so the two entries are written out instead of sharing a constant.
export const config = {
  matcher: [
    { source: "/dashboard/:path*", missing: [{ type: "header", key: "next-router-prefetch" }] },
    { source: "/play/:path*", missing: [{ type: "header", key: "next-router-prefetch" }] },
  ],
};
