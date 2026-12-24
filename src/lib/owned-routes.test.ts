import { describe, expect, it } from "vitest";
import { isUuid, ownedResource } from "./owned-routes";

const ID = "d514113a-7eff-486d-aa3c-dc345fa89d47";

describe("ownedResource", () => {
  it("finds the profile in the caregiver pages", () => {
    expect(ownedResource(`/dashboard/children/${ID}`)).toEqual({ kind: "child", id: ID });
    expect(ownedResource(`/dashboard/children/${ID}/settings`)).toEqual({ kind: "child", id: ID });
  });

  it("finds the profile and the play session in the player pages", () => {
    expect(ownedResource(`/play/${ID}`)).toEqual({ kind: "child", id: ID });
    expect(ownedResource(`/play/session/${ID}`)).toEqual({ kind: "play-session", id: ID });
  });

  it("ignores a trailing slash", () => {
    expect(ownedResource(`/play/session/${ID}/`)).toEqual({ kind: "play-session", id: ID });
  });

  it("returns the id as it is, so a malformed one can be refused", () => {
    expect(ownedResource("/dashboard/children/not-a-uuid")).toEqual({ kind: "child", id: "not-a-uuid" });
    // The router reads /play/session as a profile page with the id "session".
    expect(ownedResource("/play/session")).toEqual({ kind: "child", id: "session" });
    expect(ownedResource("/dashboard/children/new/settings")).toEqual({ kind: "child", id: "new" });
  });

  it("leaves every other path alone", () => {
    for (const path of [
      "/",
      "/dashboard",
      "/dashboard/account",
      "/dashboard/children",
      "/dashboard/children/new",
      `/dashboard/children/${ID}/something-else`,
      `/dashboard/children/${ID}/settings/more`,
      "/play",
      `/play/session/${ID}/more`,
      `/library/${ID}`,
    ]) {
      expect(ownedResource(path), path).toBeNull();
    }
  });
});

describe("isUuid", () => {
  it("accepts the form the database hands out, in either case", () => {
    expect(isUuid(ID)).toBe(true);
    expect(isUuid(ID.toUpperCase())).toBe(true);
  });

  it("refuses everything else", () => {
    for (const value of ["", "new", "not-a-uuid", ID.slice(1), `${ID}0`, ID.replaceAll("-", ""), `{${ID}}`, `${ID}%27`]) {
      expect(isUuid(value), value).toBe(false);
    }
  });
});
