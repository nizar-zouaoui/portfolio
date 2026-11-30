import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  createSession,
  deleteSession,
  updateSession,
} from "helpers/session-management";
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
} from "helpers/session-management/cookies";
import { SESSION_STATUS } from "helpers/session-management/SessionTypes";

// Three non-empty base64url segments: header.payload.signature
const JWT_SHAPE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
// <session id>.<secret>: 24 hex characters, a dot, 43 base64url characters.
const REFRESH_TOKEN_SHAPE = /^[0-9a-f]{24}\.[A-Za-z0-9_-]{43}$/;

const badRequest = (error: string) =>
  NextResponse.json({ error }, { status: 400 });

const optionalTime = (value: unknown) =>
  typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : undefined;

/**
 * Creates the session cookies from the tokens the browser got at login or
 * sign-up: `{ token, refreshToken, accessTokenExpiresAt?,
 * refreshTokenExpiresAt? }`. The refresh token goes into the httpOnly
 * AUTH_REFRESH cookie only; the answer never contains a token.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Request body must be JSON");
  }

  const fields = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const { token, refreshToken } = fields;
  if (typeof token !== "string" || token === "") {
    return badRequest("Token not provided");
  }
  if (!JWT_SHAPE.test(token)) {
    return badRequest("Token is not a valid JWT");
  }
  if (typeof refreshToken !== "string" || refreshToken === "") {
    return badRequest("Refresh token not provided");
  }
  if (!REFRESH_TOKEN_SHAPE.test(refreshToken)) {
    return badRequest("Refresh token is not valid");
  }

  try {
    await createSession({
      accessToken: token,
      refreshToken,
      accessTokenExpiresAt: optionalTime(fields.accessTokenExpiresAt) ?? "",
      refreshTokenExpiresAt: optionalTime(fields.refreshTokenExpiresAt) ?? "",
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Failed to create session" },
      { status: 500 }
    );
  }
}

/**
 * Tells whether a session exists. It never returns a token: the httpOnly
 * cookies are there so that scripts cannot read them.
 */
export async function GET(_: Request) {
  const store = await cookies();
  const exists = Boolean(store.get(REFRESH_COOKIE)?.value || store.get(ACCESS_COOKIE)?.value);
  return NextResponse.json({ authenticated: exists });
}

/**
 * Renews the session from the refresh cookie (the auth API rotates the
 * refresh token) and answers the account's email and username. 200 with
 * SESSION_DELETED when there is no session any more (the cookies are
 * cleared); 503 with SESSION_UNAVAILABLE when the auth API could not be
 * asked (the cookies are kept).
 */
export async function PUT(_: Request) {
  const sessionUpdate = await updateSession();
  const status =
    sessionUpdate?.sessionStatus === SESSION_STATUS.SESSION_UNAVAILABLE ? 503 : 200;
  return NextResponse.json(sessionUpdate, { status });
}

/** Ends this session at the auth API and clears the cookies. */
export async function DELETE(_req: Request) {
  await deleteSession();
  return NextResponse.json({ success: true });
}
