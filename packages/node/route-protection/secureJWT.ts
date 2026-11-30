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
  expiresIn?: string;
  issuer?: string;
  audience?: string;
}

export const MIN_SECRET_LENGTH = 32;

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
    expiresIn: process.env.JWT_EXPIRES_IN || "24h",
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
  const { userId, email, role, practiceId } = payload as Partial<TokenPayloadType>;
  return (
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
      (typeof practiceId === "string" && practiceId.length > 0))
  );
};

/**
 * Securely validates and decodes JWT token
 */
export const validateTokenSecure = (
  authHeader: string | undefined
): TokenPayloadType => {
  const config = validateJWTConfig();
  const token = validateAuthHeader(authHeader);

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

  return decoded;
};

export interface CreateTokenOptions {
  /** Overrides JWT_EXPIRES_IN, e.g. "60s" or a number of seconds. */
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
    // literal; the runtime value is still a string such as "24h".
    expiresIn: (options.expiresIn ??
      config.expiresIn) as SignOptions["expiresIn"],
    issuer: config.issuer,
    audience: config.audience,
    algorithm: "HS256",
  });
};
