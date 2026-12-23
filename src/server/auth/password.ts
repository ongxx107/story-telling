/**
 * Password hashing with scrypt from node:crypto, so there is no native
 * dependency to build. The parameters are stored with each hash, which lets
 * them be raised later without locking anyone out.
 */
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, type ScryptOptions } from "node:crypto";

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;
/** N = 2^15, r = 8, p = 1: about 32 MB and some tens of milliseconds per hash. */
const PARAMS = { N: 2 ** 15, r: 8, p: 1 } as const;
const MAX_MEMORY = 128 * 1024 * 1024;
const MAX_COST = 2 ** 17;

function scrypt(password: string, salt: Buffer, keyLength: number, options: ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // NFKC, so the same password typed on different keyboards hashes the same.
    scryptCallback(password.normalize("NFKC"), salt, keyLength, options, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await scrypt(password, salt, KEY_LENGTH, { ...PARAMS, maxmem: MAX_MEMORY });
  return ["scrypt", PARAMS.N, PARAMS.r, PARAMS.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, n, r, p, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const cost = { N: Number(n), r: Number(r), p: Number(p) };
  const valid = Object.values(cost).every((value) => Number.isInteger(value) && value > 0);
  // Refuse absurd parameters instead of letting a tampered row exhaust memory.
  if (!valid || cost.N > MAX_COST || cost.r > 16 || cost.p > 4) return false;

  const expected = Buffer.from(hash, "base64url");
  if (expected.length === 0) return false;
  const actual = await scrypt(password, Buffer.from(salt, "base64url"), expected.length, { ...cost, maxmem: MAX_MEMORY });
  return timingSafeEqual(actual, expected);
}

let dummy: Promise<string> | undefined;

/**
 * Spends the same time as a real check when there is no account for an email,
 * so response times do not reveal which addresses are registered.
 */
export async function verifyAgainstNothing(password: string): Promise<false> {
  dummy ??= hashPassword("no-such-account");
  await verifyPassword(password, await dummy);
  return false;
}
