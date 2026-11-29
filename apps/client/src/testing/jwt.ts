/** Tokens signed in the tests with WebCrypto, as the auth API signs them. */

const toBase64Url = (bytes: Uint8Array | string) => {
  const buffer =
    typeof bytes === "string" ? Buffer.from(bytes) : Buffer.from(bytes);
  return buffer.toString("base64url");
};

type SignOptions = {
  secret: string;
  header?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  /** Seconds since the epoch; `null` leaves exp out. Default: in one hour. */
  exp?: number | null;
};

export const signToken = async ({
  secret,
  header = { alg: "HS256", typ: "JWT" },
  payload = { userId: "u1", email: "doctor@example.com" },
  exp,
}: SignOptions) => {
  const claims: Record<string, unknown> = { ...payload };
  if (exp !== null)
    claims.exp = exp ?? Math.floor(Date.now() / 1000) + 3600;

  const unsigned = `${toBase64Url(JSON.stringify(header))}.${toBase64Url(
    JSON.stringify(claims)
  )}`;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(unsigned)
  );
  return `${unsigned}.${toBase64Url(new Uint8Array(signature))}`;
};

/** A well-formed JWT shape that is not signed with any real secret. */
export const FAKE_JWT = "aaaa.bbbb.cccc";
