// Server code only: what the two sign-in routes (POST /api/session for a
// login, POST /api/session/sign-up) share: reading the credentials from the
// body and turning the auth API's result into the answer for the page.
import "server-only";

import { NextResponse } from "next/server";

import { claimsOfTokens, SignInBody, SignInResult } from "./index";

/** The auth API's own limit on a password (1 to 1024 characters). */
const MAX_PASSWORD = 1024;
const MAX_FIELD = 320;

const text = (value: unknown, max: number) =>
  typeof value === "string" && value.length > 0 && value.length <= max ? value : undefined;

const badRequest = (message: string) => NextResponse.json({ message }, { status: 400 });

/**
 * The credentials in the body: `{ email, password }` for a login, plus
 * `username` for a sign-up. Anything else in the body is ignored, tokens
 * included. Detailed rules (email form, password length) are the auth
 * API's, which answers 422 naming the field.
 */
export const readCredentials = async (
  req: Request,
  kind: SignInBody["kind"]
): Promise<{ ok: true; body: SignInBody } | { ok: false; response: NextResponse }> => {
  let input: unknown;
  try {
    input = await req.json();
  } catch {
    return { ok: false, response: badRequest("Request body must be JSON") };
  }
  const fields = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const email = text(fields.email, MAX_FIELD);
  const password = text(fields.password, MAX_PASSWORD);
  if (!email || !password)
    return { ok: false, response: badRequest("Email and password are required") };
  if (kind === "login") return { ok: true, body: { kind, email, password } };
  const username = text(fields.username, MAX_FIELD);
  if (!username) return { ok: false, response: badRequest("A username is required") };
  return { ok: true, body: { kind, email, username, password } };
};

/**
 * The answer for the page: on success `{ success, userData, claims }`, the
 * cookies being set already; never a token. A refusal keeps the auth API's
 * status, message and field errors (without their values) and Retry-After.
 */
export const signInAnswer = (result: SignInResult) => {
  if (!result.ok)
    return NextResponse.json(result.body, {
      status: result.status,
      ...(result.retryAfter && { headers: { "Retry-After": result.retryAfter } }),
    });
  const { tokens } = result;
  return NextResponse.json(
    {
      success: true,
      userData: { email: tokens.email, username: tokens.username },
      claims: claimsOfTokens(tokens),
    },
    { status: result.status }
  );
};
