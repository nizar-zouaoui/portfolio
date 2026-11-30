/**
 * Token helpers for tests (never imported by application code). They sign
 * with the real `createSecureToken`, so tests exercise the same claims,
 * issuer, audience and algorithm as production tokens.
 *
 *   import { useTestJwtSecret, tokenForRole } from "@nizar-repo/route-protection/testing";
 *   useTestJwtSecret(); // in the test setup file
 */
import { IRole } from "@nizar-repo/auth-types";

import { createSecureToken } from "./secureJWT";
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

export const payloadForRole = (
  role: IRole,
  overrides: Partial<TokenPayloadType> = {}
): TokenPayloadType => ({
  userId: fakeObjectId(),
  email: `${role.name.toLowerCase()}-${counter}@example.test`,
  role,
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
