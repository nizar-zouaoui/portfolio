/**
 * Password storage.
 *
 * The API receives what the client sends as the password (today the SHA-256
 * hex digest of what the user typed, computed in the browser) and treats it
 * as the password. It stores a salted scrypt hash of it:
 *
 *   scrypt$N=16384,r=8,p=5$<salt, base64>$<hash, base64>
 *
 * The parameters and the salt are part of the stored string, so they can be
 * raised later: `verifyPassword` reads them from the stored value and says
 * when the value should be re-hashed with the current ones.
 *
 * Legacy values (before scrypt) are the bare 64-character hex digest the
 * client sent. They are still accepted, and `needsRehash` asks the caller to
 * replace them with a scrypt hash after a successful login.
 */
import {
  randomBytes,
  scrypt as scryptCallback,
  ScryptOptions,
  timingSafeEqual,
} from "node:crypto";

/**
 * OWASP's scrypt alternative to N=2^17, r=8, p=1 with the same cost:
 * N=2^14, r=8, p=5 (16 MiB of memory per hash).
 */
export const SCRYPT_PARAMS = { N: 16384, r: 8, p: 5 } as const;
export const SALT_BYTES = 16;
export const KEY_LENGTH = 64;

// Upper bounds for parameters read back from the database, so a corrupted or
// tampered value cannot make one login burn gigabytes of memory.
const MAX_N = 2 ** 20;
const MAX_R = 32;
const MAX_P = 16;

export type ScryptParams = { N: number; r: number; p: number };

const scrypt = (
  password: string,
  salt: Buffer,
  keyLength: number,
  options: ScryptOptions
) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCallback(password, salt, keyLength, options, (error, key) =>
      error ? reject(error) : resolve(key)
    )
  );

const scryptOptions = ({ N, r, p }: ScryptParams): ScryptOptions => ({
  N,
  r,
  p,
  // Node refuses when 128 * N * r exceeds maxmem (32 MiB by default).
  maxmem: 256 * N * r + 1024 * 1024,
});

/** A value stored before scrypt: the bare SHA-256 hex digest. */
export const isLegacyPasswordHash = (stored: string) =>
  /^[0-9a-f]{64}$/i.test(stored);

/**
 * Hashes `password` with a new random salt and the current parameters
 * (`params` exists for tests of the re-hash rule).
 */
export const hashPassword = async (
  password: string,
  params: ScryptParams = SCRYPT_PARAMS
): Promise<string> => {
  const salt = randomBytes(SALT_BYTES);
  const hash = await scrypt(password, salt, KEY_LENGTH, scryptOptions(params));
  const { N, r, p } = params;
  return `scrypt$N=${N},r=${r},p=${p}$${salt.toString("base64")}$${hash.toString("base64")}`;
};

const parseScryptHash = (stored: string) => {
  const match = stored.match(
    /^scrypt\$N=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/]+={0,2})\$([A-Za-z0-9+/]+={0,2})$/
  );
  if (!match) return undefined;
  const [, n, r, p, salt, hash] = match;
  const params = { N: Number(n), r: Number(r), p: Number(p) };
  const isPowerOfTwo = params.N > 1 && (params.N & (params.N - 1)) === 0;
  if (
    !isPowerOfTwo ||
    params.N > MAX_N ||
    params.r < 1 ||
    params.r > MAX_R ||
    params.p < 1 ||
    params.p > MAX_P
  )
    return undefined;
  return {
    params,
    salt: Buffer.from(salt, "base64"),
    hash: Buffer.from(hash, "base64"),
  };
};

const sameParams = (a: ScryptParams, b: ScryptParams) =>
  a.N === b.N && a.r === b.r && a.p === b.p;

export interface PasswordCheck {
  valid: boolean;
  /** True when the password matched a value that should be re-hashed now. */
  needsRehash: boolean;
}

/** Constant-time comparison of two strings. */
const safeEqualStrings = (a: string, b: string) => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) {
    // Compare anyway so the time does not depend on where they differ.
    timingSafeEqual(right, right);
    return false;
  }
  return timingSafeEqual(left, right);
};

/** Checks `password` against a stored value (scrypt or legacy digest). */
export const verifyPassword = async (
  password: string,
  stored: string
): Promise<PasswordCheck> => {
  if (isLegacyPasswordHash(stored)) {
    // The browser sends a lowercase digest; the legacy value is that digest.
    const valid = safeEqualStrings(password, stored);
    return { valid, needsRehash: valid };
  }

  const parsed = parseScryptHash(stored);
  if (!parsed) return { valid: false, needsRehash: false };

  const candidate = await scrypt(
    password,
    parsed.salt,
    parsed.hash.length,
    scryptOptions(parsed.params)
  );
  const valid = timingSafeEqual(candidate, parsed.hash);
  return {
    valid,
    needsRehash: valid && !sameParams(parsed.params, SCRYPT_PARAMS),
  };
};

let dummyHash: Promise<string> | undefined;

/**
 * Does the work of one password check against a throwaway hash, so a login
 * for an unknown email takes about as long as one with a wrong password.
 */
export const burnPasswordCheck = async (password: string) => {
  dummyHash ??= hashPassword(randomBytes(32).toString("hex"));
  await verifyPassword(password, await dummyHash);
};
