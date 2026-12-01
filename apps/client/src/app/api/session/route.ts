import { NextResponse } from "next/server";

import { forwardedClientAddress } from "helpers/clientAddress";
import { refuseCrossSite } from "helpers/requestProtection.server";
import {
  currentSession,
  deleteSession,
  signIn,
  updateSession,
} from "helpers/session-management";
import { SESSION_STATUS } from "helpers/session-management/SessionTypes";
import { readCredentials, signInAnswer } from "helpers/session-management/signInRoute";

/**
 * Login: `{ email, password }` (the password as typed). The Next server asks
 * the auth API, sets the session cookies (the tokens only in httpOnly ones)
 * and answers what the page may know: `{ success, userData, claims }`, never
 * a token. A refusal is the auth API's status and message (401, 422, 429
 * with Retry-After); 502 when it could not be asked. Tokens are not accepted
 * from the browser any more. Only the site's own pages may call it (Origin),
 * which also stops another site from signing the visitor in.
 */
export async function POST(req: Request) {
  const refusal = await refuseCrossSite(req, { session: "ignore" });
  if (refusal) return refusal;
  const credentials = await readCredentials(req, "login");
  if (!credentials.ok) return credentials.response;
  const result = await signIn(credentials.body, forwardedClientAddress(req.headers));
  return signInAnswer(result);
}

/**
 * What the page may know about the session, without any side effect:
 * `{ authenticated, claims }` (see currentSession). Never a token.
 */
export async function GET(_: Request) {
  return NextResponse.json(await currentSession());
}

/**
 * Renews the session from the refresh cookie (the auth API rotates the
 * refresh token) and answers the account's email and username and its
 * claims. 200 with SESSION_DELETED when there is no session any more (the
 * cookies are cleared); 503 with SESSION_UNAVAILABLE when the auth API could
 * not be asked (the cookies are kept). Needs the session's X-CSRF-Token.
 */
export async function PUT(req: Request) {
  const refusal = await refuseCrossSite(req);
  if (refusal) return refusal;
  const sessionUpdate = await updateSession();
  const status =
    sessionUpdate?.sessionStatus === SESSION_STATUS.SESSION_UNAVAILABLE ? 503 : 200;
  return NextResponse.json(sessionUpdate, { status });
}

/** Ends this session at the auth API and clears the cookies. Needs the session's X-CSRF-Token. */
export async function DELETE(req: Request) {
  const refusal = await refuseCrossSite(req);
  if (refusal) return refusal;
  await deleteSession();
  return NextResponse.json({ success: true });
}
