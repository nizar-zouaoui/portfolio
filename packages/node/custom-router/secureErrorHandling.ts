/**
 * Secure error handling utilities.
 *
 * Every error an API answers goes through `toErrorResponse`, so the body has
 * one shape (`message`, `timestamp`, optional `fields`) whatever raised it:
 * a handler, a validator, `protectRoute`, the JSON body parser or an unknown
 * path. Client errors (4xx) keep their message; server errors (5xx) answer a
 * fixed message and never expose internal details.
 */

import { ValidationError } from "express-validator";

export interface SecureErrorResponse {
  message: string;
  fields?: ValidationError[];
  timestamp: string;
}

export interface ErrorWithDetails extends Error {
  status?: number;
  statusCode?: number;
  fields?: ValidationError[];
  code?: string | number;
  type?: string;
  expose?: boolean;
}

export const INTERNAL_SERVER_ERROR_MESSAGE = "Internal Server Error";

/**
 * Sanitizes error messages to prevent information disclosure
 */
export const sanitizeErrorMessage = (message: string): string => {
  // Remove file paths
  const withoutPaths = message.replace(/\/[^\s]*/g, "[PATH_REMOVED]");

  // Remove potential sensitive information patterns
  const withoutSensitive = withoutPaths
    .replace(/password[=:]\s*\S+/gi, "password=[REDACTED]")
    .replace(/token[=:]\s*\S+/gi, "token=[REDACTED]")
    .replace(/key[=:]\s*\S+/gi, "key=[REDACTED]");

  return withoutSensitive;
};

const isHttpStatus = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 400 &&
  value <= 599;

/**
 * Status code for an error: its own 4xx/5xx `status` (http-errors, body
 * parser), a mapping for the Mongoose errors that mean "bad input", else 500.
 */
export const getErrorStatus = (error: unknown): number => {
  const details = (error ?? {}) as ErrorWithDetails;
  if (isHttpStatus(details.status)) return details.status;
  if (isHttpStatus(details.statusCode)) return details.statusCode;
  // A Mongoose validation or cast error that got past the request validators
  // is still the client's input, not a server fault.
  if (details.name === "ValidationError") return 422;
  if (details.name === "CastError") return 400;
  return 500;
};

const clientMessage = (error: ErrorWithDetails, status: number): string => {
  // The JSON body parser reports the parser's own message ("Unexpected token
  // ... in JSON at position 1"); answer a stable one.
  if (error.type === "entity.parse.failed") return "Malformed JSON body";
  if (error.name === "ValidationError" && status === 422)
    return "Unprocessable Entity";
  if (error.name === "CastError" && status === 400) return "Invalid value";
  return sanitizeErrorMessage(error.message || "An error occurred");
};

/**
 * Creates a secure error response without exposing sensitive information.
 */
/**
 * 502, 503 and 504 raised on purpose (http-errors, with a status) describe a
 * dependency, not this server's internals, so their message is kept.
 */
const isDeliberateGatewayError = (error: ErrorWithDetails, status: number) =>
  status >= 502 && status <= 504 && error.status === status;

export const createSecureErrorResponse = (
  error: ErrorWithDetails,
  status: number = getErrorStatus(error)
): SecureErrorResponse => {
  const response: SecureErrorResponse = {
    message:
      status >= 500 && !isDeliberateGatewayError(error, status)
        ? INTERNAL_SERVER_ERROR_MESSAGE
        : clientMessage(error, status),
    timestamp: new Date().toISOString(),
  };

  if (status < 500 && Array.isArray(error.fields)) {
    response.fields = error.fields;
  }

  return response;
};

export const toErrorResponse = (
  error: unknown
): { status: number; body: SecureErrorResponse } => {
  const details = (
    typeof error === "object" && error !== null
      ? error
      : new Error(String(error))
  ) as ErrorWithDetails;
  const status = getErrorStatus(details);
  return { status, body: createSecureErrorResponse(details, status) };
};
