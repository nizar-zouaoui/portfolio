import { FORGOT_PASSWORD_MESSAGE } from "@nizar-repo/auth-types/security/passwordReset";

import { NextResponse } from "next/server";

import { forwardedClientAddress } from "helpers/clientAddress";
import { answerOf, callAuthApi, readObject } from "helpers/emailAccount.server";
import { refuseCrossSite } from "helpers/requestProtection.server";

const MAX_EMAIL_LENGTH = 320;

/**
 * Asks for a password reset link: `{ email }`. No session (the visitor
 * cannot sign in), so only the Origin is checked, as for login. The email
 * goes to the auth API (directly, with the browser's address for its rate
 * limit) and nowhere else: it is never logged. Answers the auth API's 202
 * (the same whether an account uses the email or not), 422 for an email
 * that cannot be one, 429 with Retry-After when this browser's address
 * asked too often, or 502 when the auth API could not be asked.
 */
export async function POST(req: Request) {
  const refusal = await refuseCrossSite(req, { session: "ignore" });
  if (refusal) return refusal;
  const body = await readObject(req);
  const email = body?.email;
  if (typeof email !== "string" || !email.trim() || email.length > MAX_EMAIL_LENGTH)
    return NextResponse.json(
      { message: "Invalid email", fields: [{ path: "email", msg: "Invalid email" }] },
      { status: 422 }
    );
  const answer = await callAuthApi((api) => api.forgotPassword({ body: { email } }), {
    clientAddress: forwardedClientAddress(req.headers),
  }, 202);
  // The page shows the one message whatever the auth API worded.
  return answerOf(answer.status === 202 ? { ...answer, body: { message: FORGOT_PASSWORD_MESSAGE } } : answer);
}
