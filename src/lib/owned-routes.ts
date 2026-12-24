/**
 * The pages that show one child profile or one play session, by path.
 *
 * The proxy uses this to answer 404 for an id that cannot be shown, before the
 * page starts to stream (see src/proxy.ts). Keep it in step with the routes
 * under src/app/dashboard/children and src/app/play.
 */
export type OwnedResource = { kind: "child" | "play-session"; id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Every id the app hands out is a UUID in this form, so anything else can be refused without a query. */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** The profile or play session a path is about, or null for any other path. */
export function ownedResource(pathname: string): OwnedResource | null {
  const parts = pathname.split("/").filter(Boolean);
  const [area, second, third, fourth] = parts;

  if (area === "dashboard" && second === "children") {
    // /dashboard/children/new is the form for a new profile, not a profile.
    if (parts.length === 3 && third !== "new") return { kind: "child", id: third };
    if (parts.length === 4 && fourth === "settings") return { kind: "child", id: third };
    return null;
  }
  if (area === "play") {
    if (parts.length === 3 && second === "session") return { kind: "play-session", id: third };
    if (parts.length === 2) return { kind: "child", id: second };
  }
  return null;
}
