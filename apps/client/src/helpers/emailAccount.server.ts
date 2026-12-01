// Server code only: the Next server's calls to the auth API for email
// confirmation and the change of address (POST /api/email/confirm,
// POST /api/email/resend, POST and DELETE /api/profile/email). They go to
// the auth API directly, like login (helpers/authApi.server), so the auth
// API counts the browser's own address in its rate limits. Nothing here
// ever logs a request body: it may hold a one-time token or a password.
import type { AuthSDK } from "@nizar-repo/auth-sdk";
import "server-only";

import { NextResponse } from "next/server";

import { createAuthApi } from "./authApi.server";

export type AuthAnswer = { status: number; body: unknown; retryAfter?: string };

export const AUTH_UNREACHABLE_MESSAGE = "The service could not be reached. Please try again.";

/** An error answer without anything the request sent (field values, tokens). */
export const withoutValues = (body: unknown): unknown => {
  if (!body || typeof body !== "object") return { message: "Request refused" };
  const { message, fields } = body as Record<string, unknown>;
  return {
    ...(typeof message === "string" && { message }),
    ...(Array.isArray(fields) && {
      fields: fields.map((field) => {
        const { path, msg } = (field ?? {}) as Record<string, unknown>;
        return { path, msg };
      }),
    }),
  };
};

/**
 * Runs one auth API call for the browser at `clientAddress`, with the
 * session's access token when given. Answers its status and body; a
 * refusal keeps the status, message, field errors (without values) and
 * Retry-After; no answer at all is a 502.
 */
export const callAuthApi = async <T>(
  work: (api: AuthSDK) => Promise<T>,
  options: { accessToken?: string; clientAddress?: string },
  successStatus = 200
): Promise<AuthAnswer> => {
  try {
    const body = await work(createAuthApi(options));
    return { status: successStatus, body };
  } catch (error) {
    const response = (error as { response?: { status?: unknown; data?: unknown; headers?: Record<string, unknown> } })
      .response;
    if (!response || typeof response.status !== "number" || response.status >= 500)
      return { status: 502, body: { message: AUTH_UNREACHABLE_MESSAGE } };
    const retryAfter = response.headers?.["retry-after"];
    return {
      status: response.status,
      body: withoutValues(response.data),
      ...(typeof retryAfter === "string" && { retryAfter }),
    };
  }
};

/** The answer for the page, with Retry-After passed on. */
export const answerOf = ({ status, body, retryAfter }: AuthAnswer) =>
  NextResponse.json(body ?? {}, {
    status,
    ...(retryAfter && { headers: { "Retry-After": retryAfter } }),
  });

/** The JSON body of a request as an object, or null when it is not one. */
export const readObject = async (req: Request): Promise<Record<string, unknown> | null> => {
  try {
    const input: unknown = await req.json();
    return input && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};
