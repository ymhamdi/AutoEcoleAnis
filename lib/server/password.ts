import "server-only";
import { randomBytes, scrypt, scryptSync, timingSafeEqual, type ScryptOptions } from "node:crypto";

// Format: scrypt$N$r$p$saltB64$keyB64
const PARAMS = { N: 16384, r: 8, p: 1 } as const;
const KEY_LENGTH = 64;

function deriveKey(password: string, salt: Buffer, options: ScryptOptions, keyLength = KEY_LENGTH) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, keyLength, options, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

function encode(salt: Buffer, key: Buffer) {
  return ["scrypt", PARAMS.N, PARAMS.r, PARAMS.p, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return encode(salt, await deriveKey(password, salt, PARAMS));
}

/** Synchronous variant, only for seeding. */
export function hashPasswordSync(password: string) {
  const salt = randomBytes(16);
  return encode(salt, scryptSync(password.normalize("NFKC"), salt, KEY_LENGTH, PARAMS));
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, n, r, p, saltB64, keyB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const actual = await deriveKey(
    password,
    Buffer.from(saltB64, "base64"),
    { N: Number(n), r: Number(r), p: Number(p) },
    expected.length,
  );
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Compared against when the e-mail is unknown, so response time doesn't reveal which accounts exist.
let dummyHash: string | undefined;
export function getDummyHash() {
  return (dummyHash ??= hashPasswordSync(randomBytes(12).toString("hex")));
}
