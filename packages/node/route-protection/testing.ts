/**
 * Token helpers for tests (never imported by application code). They sign
 * with the real `createSecureToken`, so tests exercise the same claims,
 * issuer, audience and algorithm as production tokens.
 *
 *   import { useTestJwtSecret, tokenForRole } from "@nizar-repo/route-protection/testing";
 *   useTestJwtSecret(); // in the test setup file
 */
import { IRole } from "@nizar-repo/auth-types";
import { ACCESS_TOKEN_COOKIE } from "@nizar-repo/auth-types/security/cookies";
import { csrfTokenFor } from "@nizar-repo/auth-types/security/csrf";
import { decode, sign } from "jsonwebtoken";

import {
  createSecureToken,
  validateAuthHeader,
  validateJWTConfig,
  validateTokenSecure,
} from "./secureJWT";
import { TokenPayloadType } from "./tokenPayloadType";

/** A test-only secret (at least 32 characters); protects nothing. */
export const TEST_JWT_SECRET = "test-only-jwt-secret-0123456789abcdef";

/** Sets the JWT environment the APIs read to known test values. */
export const useTestJwtSecret = () => {
  process.env.JWT_SECRET_KEY = TEST_JWT_SECRET;
  delete process.env.ACCESS_TOKEN_LIFETIME_SECONDS;
  delete process.env.JWT_ISSUER;
  delete process.env.JWT_AUDIENCE;
};

/**
 * Two practices for isolation tests. Clinical API tests sign their tokens in
 * TEST_PRACTICE_A by default (see `tokenInPractice`); TEST_PRACTICE_B is the
 * "other" practice whose data must stay invisible.
 */
export const TEST_PRACTICE_A = "0000000000000000000000a1";
export const TEST_PRACTICE_B = "0000000000000000000000b2";

let counter = 0;
/** A fresh 24-hex-character id, unique within the test process. */
export const fakeObjectId = () =>
  (Date.now().toString(16) + (counter++).toString(16).padStart(6, "0"))
    .padStart(24, "0")
    .slice(-24);

/**
 * A user token's payload, with a fresh session id (`sid`) like every token
 * the auth API issues. Pass `{ sid: undefined }` for a token from before the
 * session model, which the APIs refuse.
 */
export const payloadForRole = (
  role: IRole,
  overrides: Partial<TokenPayloadType> = {}
): TokenPayloadType => ({
  userId: fakeObjectId(),
  email: `${role.name.toLowerCase()}-${counter}@example.test`,
  role,
  sid: fakeObjectId(),
  ...overrides,
});

/** A valid token for an account holding `role`. */
export const tokenForRole = (
  role: IRole,
  overrides: Partial<TokenPayloadType> = {}
) => createSecureToken(payloadForRole(role, overrides));

/**
 * A valid token for an account holding `role` in `practiceId` (default
 * TEST_PRACTICE_A). Pass `null` for an account in no practice.
 */
export const tokenInPractice = (
  role: IRole,
  practiceId: string | null = TEST_PRACTICE_A,
  overrides: Partial<TokenPayloadType> = {}
) =>
  tokenForRole(role, {
    ...(practiceId === null ? {} : { practiceId }),
    ...overrides,
  });

/** A correctly signed token that expired a minute ago. */
export const expiredToken = (payload: TokenPayloadType) =>
  createSecureToken(payload, { expiresIn: -60 });

/** A well-formed token signed with another secret. */
export const tokenWithWrongSignature = (payload: TokenPayloadType) => {
  const secret = process.env.JWT_SECRET_KEY;
  process.env.JWT_SECRET_KEY = `${TEST_JWT_SECRET}-but-another-one`;
  try {
    return createSecureToken(payload);
  } finally {
    process.env.JWT_SECRET_KEY = secret;
  }
};

export const bearer = (token: string) => `Bearer ${token}`;

/**
 * A token signed like a real one (secret, issuer, audience, algorithm,
 * lifetime) but with any claims, for tests of what the APIs do with a token
 * whose claims are not the ones the auth API writes.
 */
export const tokenWithClaims = (claims: object): string => {
  const config = validateJWTConfig();
  return sign(claims, config.secret, {
    expiresIn: config.expiresIn,
    issuer: config.issuer,
    audience: config.audience,
    algorithm: "HS256",
  });
};

/**
 * The verified payload of an `Authorization: Bearer` header with the `iat`
 * and `exp` claims that `validateTokenSecure` leaves out of its type.
 */
export const claimsOf = (
  authorization: string | undefined
): TokenPayloadType & { iat: number; exp: number } => {
  const payload = validateTokenSecure(authorization);
  const claims = decode(validateAuthHeader(authorization));
  if (claims === null || typeof claims === "string")
    throw new Error("The token has no claims");
  const { iat, exp } = claims;
  if (iat === undefined || exp === undefined)
    throw new Error("The token has no iat or exp claim");
  return { ...payload, iat, exp };
};

/**
 * Every route an Express 5 app answers, as "METHOD path" (the path as the
 * route was declared, without the router's mount path), sorted. For tests
 * that keep an audited list of routes up to date.
 */
export const declaredRoutes = (app: unknown): string[] => {
  type Layer = {
    route?: { path: string; methods: Record<string, boolean> };
    handle?: { stack?: Layer[] };
  };
  const routes: string[] = [];
  const walk = (stack: Layer[] = []) => {
    for (const layer of stack) {
      if (layer.route) {
        for (const [method, on] of Object.entries(layer.route.methods))
          if (on) routes.push(`${method.toUpperCase()} ${layer.route.path}`);
      } else if (layer.handle?.stack) walk(layer.handle.stack);
    }
  };
  walk((app as { router?: { stack?: Layer[] } }).router?.stack);
  return routes.sort();
};

/** The origin the API tests list in CORS_ORIGINS (each API's src/test/setup.ts). */
export const TEST_SITE_ORIGIN = "https://clinic.example.test";

/** The `sid` of a token (not verified), or undefined. */
const sidOf = (token: string): string | undefined => {
  const payload = JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as {
    sid?: string;
  };
  return payload.sid;
};

/**
 * Headers of a browser request authenticated by the session cookie alone,
 * as the dashboard sends it: the cookie, the site's `Origin`, and (unless
 * `csrf: false`) the session's `X-CSRF-Token`.
 */
export const cookieRequestHeaders = async (
  token: string,
  { origin = TEST_SITE_ORIGIN, csrf = true }: { origin?: string | null; csrf?: boolean } = {}
): Promise<Record<string, string>> => {
  const headers: Record<string, string> = { Cookie: `${ACCESS_TOKEN_COOKIE}=${token}` };
  if (origin !== null) headers.Origin = origin;
  const sid = sidOf(token);
  if (csrf && sid)
    headers["X-CSRF-Token"] = await csrfTokenFor(process.env.JWT_SECRET_KEY ?? "", sid);
  return headers;
};

/**
 * Authorization headers every protected route must answer with 401, as
 * [description, header] pairs (`undefined` means no header).
 */
export const invalidAuthorizationHeaders = (
  payload: TokenPayloadType
): [string, string | undefined][] => [
  ["no Authorization header", undefined],
  ["a malformed Authorization header", "Bearer not-a-jwt"],
  ["a token without the Bearer scheme", createSecureToken(payload)],
  ["an expired token", bearer(expiredToken(payload))],
  ["a token signed with another secret", bearer(tokenWithWrongSignature(payload))],
];
