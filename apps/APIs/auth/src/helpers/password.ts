/**
 * Password storage.
 *
 * The browsers send the password as the user typed it, over TLS. The API
 * stores a salted scrypt hash of it, in the current scheme:
 *
 *   scrypt-typed$N=16384,r=8,p=5$<salt, base64>$<hash, base64>
 *
 * Older accounts hold one of two earlier forms, from when the browser sent
 * the SHA-256 hex digest of the typed password instead of the password:
 *
 *   scrypt$N=...,r=...,p=...$<salt>$<hash>   scrypt of that digest
 *   <64 hex characters>                       the digest itself (before scrypt)
 *
 * `verifyPassword` takes the typed password and checks it against whichever
 * form the account has, computing the digest itself for the two older ones.
 * On a match against an older form (or older scrypt parameters) it asks the
 * caller to store the current form (`needsRehash`), so each account moves to
 * the current scheme at its first successful login.
 *
 * What a browser tab loaded before this change sends (the digest instead of
 * the password) is checked like any other typed password: the API digests it
 * again, so it matches no stored form and the login fails with the usual
 * "Invalid email or password". The digest is never accepted as a password.
 */
import {
  createHash,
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

/** The marker of the current scheme: scrypt of the password as typed. */
export const TYPED_SCHEME = "scrypt-typed";
/** The marker of the previous scheme: scrypt of the browser's SHA-256 hex digest. */
export const DIGEST_SCHEME = "scrypt";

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

/**
 * The SHA-256 hex digest of the typed password: what the browsers sent as
 * the password before this scheme (crypto.subtle over the UTF-8 bytes).
 */
export const browserDigest = (typed: string) =>
  createHash("sha256").update(typed, "utf8").digest("hex");

/** A value stored before scrypt: the bare SHA-256 hex digest. */
export const isLegacyPasswordHash = (stored: string) =>
  /^[0-9a-f]{64}$/i.test(stored);

/** Which form a stored value has. */
export type StoredScheme = "typed" | "digest-scrypt" | "digest" | "unknown";

export const storedScheme = (stored: string): StoredScheme => {
  if (stored.startsWith(`${TYPED_SCHEME}$`)) return "typed";
  if (stored.startsWith(`${DIGEST_SCHEME}$`)) return "digest-scrypt";
  if (isLegacyPasswordHash(stored)) return "digest";
  return "unknown";
};

const encode = (scheme: string, params: ScryptParams, salt: Buffer, hash: Buffer) =>
  `${scheme}$N=${params.N},r=${params.r},p=${params.p}$${salt.toString("base64")}$${hash.toString("base64")}`;

const scryptWithNewSalt = async (
  scheme: string,
  value: string,
  params: ScryptParams
) => {
  const salt = randomBytes(SALT_BYTES);
  const hash = await scrypt(value, salt, KEY_LENGTH, scryptOptions(params));
  return encode(scheme, params, salt, hash);
};

/**
 * Hashes the typed `password` with a new random salt and the current
 * parameters, in the current scheme (`params` exists for tests of the
 * re-hash rule).
 */
export const hashPassword = (
  password: string,
  params: ScryptParams = SCRYPT_PARAMS
): Promise<string> => scryptWithNewSalt(TYPED_SCHEME, password, params);

/**
 * The previous stored form of a typed password: scrypt of its SHA-256 hex
 * digest. Nothing writes it any more; tests and fixtures use it to build
 * accounts as they were stored before the current scheme.
 */
export const hashBrowserDigestForTests = (
  typed: string,
  params: ScryptParams = SCRYPT_PARAMS
): Promise<string> => scryptWithNewSalt(DIGEST_SCHEME, browserDigest(typed), params);

const parseScryptHash = (stored: string, scheme: string) => {
  const prefix = `${scheme}$`;
  if (!stored.startsWith(prefix)) return undefined;
  const match = stored
    .slice(prefix.length)
    .match(
      /^N=(\d+),r=(\d+),p=(\d+)\$([A-Za-z0-9+/]+={0,2})\$([A-Za-z0-9+/]+={0,2})$/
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
  /**
   * True when the password matched a value that should be stored again now
   * (an older scheme or older scrypt parameters).
   */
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

const checkScrypt = async (
  value: string,
  parsed: NonNullable<ReturnType<typeof parseScryptHash>>
) => {
  const candidate = await scrypt(
    value,
    parsed.salt,
    parsed.hash.length,
    scryptOptions(parsed.params)
  );
  return timingSafeEqual(candidate, parsed.hash);
};

let dummyHash: Promise<string> | undefined;
const throwawayHash = () =>
  (dummyHash ??= hashPassword(randomBytes(32).toString("hex")));

/**
 * Does the work of one password check against a throwaway hash in the
 * current scheme: one scrypt with the current parameters, the cost of a real
 * check. Used for an unknown email, so its login takes about as long as one
 * with a wrong password.
 */
export const burnPasswordCheck = async (password: string) => {
  await verifyPassword(password, await throwawayHash());
};

/**
 * Checks the typed `password` against a stored value of any scheme. Every
 * path costs one scrypt with the stored (or, for the bare digest, the
 * current) parameters, so the time does not tell which scheme an account
 * has.
 */
export const verifyPassword = async (
  password: string,
  stored: string
): Promise<PasswordCheck> => {
  switch (storedScheme(stored)) {
    case "typed": {
      const parsed = parseScryptHash(stored, TYPED_SCHEME);
      if (!parsed) return { valid: false, needsRehash: false };
      const valid = await checkScrypt(password, parsed);
      return {
        valid,
        needsRehash: valid && !sameParams(parsed.params, SCRYPT_PARAMS),
      };
    }
    case "digest-scrypt": {
      const parsed = parseScryptHash(stored, DIGEST_SCHEME);
      if (!parsed) return { valid: false, needsRehash: false };
      const valid = await checkScrypt(browserDigest(password), parsed);
      return { valid, needsRehash: valid };
    }
    case "digest": {
      // The stored digest needs no scrypt to check; the throwaway one keeps
      // the time of this path equal to the others.
      const valid = safeEqualStrings(
        browserDigest(password),
        stored.toLowerCase()
      );
      await checkScrypt(
        password,
        parseScryptHash(await throwawayHash(), TYPED_SCHEME)!
      );
      return { valid, needsRehash: valid };
    }
    default:
      return { valid: false, needsRehash: false };
  }
};
