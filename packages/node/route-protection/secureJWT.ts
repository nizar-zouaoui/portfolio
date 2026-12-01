/**
 * Secure JWT utilities
 */

import createError from "http-errors";
import {
  JsonWebTokenError,
  sign,
  SignOptions,
  TokenExpiredError,
  verify,
} from "jsonwebtoken";

import { TokenPayloadType } from "./tokenPayloadType";

export interface JWTConfig {
  secret: string;
  /** Lifetime of an access token, in seconds (ACCESS_TOKEN_LIFETIME_SECONDS). */
  expiresIn: number;
  issuer?: string;
  audience?: string;
}

export const MIN_SECRET_LENGTH = 32;

/**
 * Access token lifetime: ACCESS_TOKEN_LIFETIME_SECONDS, a whole number of
 * seconds from 10 seconds to one hour; 15 minutes when unset. Anything else
 * (not a whole number, out of range) logs one warning and uses the default.
 * The short bound exists for end-to-end tests; the long one keeps a stolen
 * access token, which cannot be revoked, short-lived.
 */
export const ACCESS_TOKEN_LIFETIME_VARIABLE = "ACCESS_TOKEN_LIFETIME_SECONDS";
export const DEFAULT_ACCESS_TOKEN_LIFETIME_SECONDS = 15 * 60;
export const MIN_ACCESS_TOKEN_LIFETIME_SECONDS = 10;
export const MAX_ACCESS_TOKEN_LIFETIME_SECONDS = 60 * 60;

const warnedLifetimes = new Set<string>();

export const accessTokenLifetimeSeconds = (
  env: NodeJS.ProcessEnv = process.env
): number => {
  const raw = env[ACCESS_TOKEN_LIFETIME_VARIABLE]?.trim();
  if (!raw) return DEFAULT_ACCESS_TOKEN_LIFETIME_SECONDS;
  const value = Number(raw);
  if (
    /^\d+$/.test(raw) &&
    value >= MIN_ACCESS_TOKEN_LIFETIME_SECONDS &&
    value <= MAX_ACCESS_TOKEN_LIFETIME_SECONDS
  )
    return value;
  if (!warnedLifetimes.has(raw)) {
    warnedLifetimes.add(raw);
    console.warn(
      `${ACCESS_TOKEN_LIFETIME_VARIABLE} must be a whole number of seconds from ` +
        `${MIN_ACCESS_TOKEN_LIFETIME_SECONDS} to ${MAX_ACCESS_TOKEN_LIFETIME_SECONDS} ` +
        `(got "${raw}"); using ${DEFAULT_ACCESS_TOKEN_LIFETIME_SECONDS}`
    );
  }
  return DEFAULT_ACCESS_TOKEN_LIFETIME_SECONDS;
};

/**
 * Securely validates JWT configuration
 */
export const validateJWTConfig = (): JWTConfig => {
  const secret = process.env.JWT_SECRET_KEY;

  if (!secret) {
    throw createError(500, "JWT configuration is missing");
  }

  // Validate secret strength
  if (secret.length < MIN_SECRET_LENGTH) {
    throw createError(
      500,
      `JWT secret must be at least ${MIN_SECRET_LENGTH} characters long`
    );
  }

  return {
    secret,
    expiresIn: accessTokenLifetimeSeconds(),
    issuer: process.env.JWT_ISSUER || "medical-app",
    audience: process.env.JWT_AUDIENCE || "medical-app-users",
  };
};

/**
 * Securely validates authorization header format
 */
export const validateAuthHeader = (authHeader: string | undefined): string => {
  if (!authHeader) {
    throw createError(401, "Authorization header is required");
  }

  // Check Bearer token format
  const bearerMatch = authHeader.match(
    /^Bearer\s+([A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+)$/
  );

  if (!bearerMatch) {
    throw createError(
      401,
      "Invalid authorization header format. Expected: Bearer <token>"
    );
  }

  return bearerMatch[1];
};

/** True when `payload` has the claims every API relies on. */
export const isTokenPayload = (payload: unknown): payload is TokenPayloadType => {
  if (!payload || typeof payload !== "object") return false;
  const { userId, email, role, practiceId, sid } =
    payload as Partial<TokenPayloadType>;
  const { exp } = payload as { exp?: unknown };
  return (
    // Every token this system issues expires: a token without a numeric
    // exp is refused, whoever signed it.
    typeof exp === "number" &&
    Number.isFinite(exp) &&
    typeof userId === "string" &&
    userId.length > 0 &&
    typeof email === "string" &&
    email.length > 0 &&
    !!role &&
    typeof role === "object" &&
    typeof role.name === "string" &&
    Array.isArray(role.accessResources) &&
    // Optional; when present it is a non-empty string.
    (practiceId === undefined ||
      (typeof practiceId === "string" && practiceId.length > 0)) &&
    // Optional (service tokens have none); when present a non-empty string.
    (sid === undefined || (typeof sid === "string" && sid.length > 0))
  );
};

/** Role name carried by service tokens; no account has it. */
export const SERVICE_ROLE_NAME = "SERVICE";

/**
 * Whether a payload is a service token's (role SERVICE, subject
 * `service:<name>`). Only those may come without a session id.
 */
export const isServicePayload = (payload: TokenPayloadType): boolean =>
  payload.role.name === SERVICE_ROLE_NAME && payload.userId.startsWith("service:");

/** A JWT's shape: three non-empty base64url parts. */
export const JWT_SHAPE = /^[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+\.[A-Za-z0-9\-_=]+$/;

/**
 * Verifies an access token (signature, algorithm, issuer, audience, expiry,
 * claims) and answers its payload; 401 otherwise. A user token must carry
 * the session id (`sid`) that every login, sign-up and renewal puts in it:
 * a token issued before the session model has none and is refused with the
 * same 401 as any other invalid payload. Service tokens have no session.
 */
export const verifyAccessToken = (token: string): TokenPayloadType => {
  const config = validateJWTConfig();

  let decoded: unknown;
  try {
    decoded = verify(token, config.secret, {
      issuer: config.issuer,
      audience: config.audience,
      algorithms: ["HS256"], // Explicitly specify allowed algorithms
    });
  } catch (error) {
    if (error instanceof TokenExpiredError) {
      throw createError(401, "Token has expired");
    } else if (error instanceof JsonWebTokenError) {
      throw createError(401, "Invalid token");
    }
    throw error;
  }

  if (!isTokenPayload(decoded)) {
    throw createError(401, "Invalid token payload");
  }
  if (decoded.sid === undefined && !isServicePayload(decoded)) {
    throw createError(401, "Invalid token payload");
  }

  return decoded;
};

/**
 * Validates an `Authorization: Bearer <token>` header and the token in it
 * (see verifyAccessToken).
 */
export const validateTokenSecure = (
  authHeader: string | undefined
): TokenPayloadType => verifyAccessToken(validateAuthHeader(authHeader));

export interface CreateTokenOptions {
  /**
   * Overrides the access token lifetime (ACCESS_TOKEN_LIFETIME_SECONDS),
   * e.g. "60s" or a number of seconds.
   */
  expiresIn?: string | number;
}

/**
 * Creates a secure JWT token with proper configuration
 */
export const createSecureToken = (
  payload: Omit<TokenPayloadType, "iat" | "exp">,
  options: CreateTokenOptions = {}
): string => {
  const config = validateJWTConfig();

  return sign(payload, config.secret, {
    // @types/jsonwebtoken 9.0.10 types expiresIn as a number or an ms-style
    // literal; an override may be a string such as "60s".
    expiresIn: (options.expiresIn ??
      config.expiresIn) as SignOptions["expiresIn"],
    issuer: config.issuer,
    audience: config.audience,
    algorithm: "HS256",
  });
};

/**
 * An access token for an account's session, with its expiry: the lifetime
 * is ACCESS_TOKEN_LIFETIME_SECONDS (15 minutes by default). `expiresAt` is
 * read back from the signed token's `exp`, so it is exactly what the APIs
 * will enforce.
 */
export const createAccessToken = (
  payload: Omit<TokenPayloadType, "iat" | "exp">
): { token: string; expiresAt: Date } => {
  const token = createSecureToken(payload);
  const { exp } = JSON.parse(
    Buffer.from(token.split(".")[1], "base64url").toString("utf8")
  ) as { exp: number };
  return { token, expiresAt: new Date(exp * 1000) };
};
