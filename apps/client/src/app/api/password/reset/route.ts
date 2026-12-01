import { EMAIL_TOKEN_PATTERN } from "@nizar-repo/auth-types/security/emailConfirmation";
import { INVALID_RESET_LINK_MESSAGE } from "@nizar-repo/auth-types/security/passwordReset";

import { NextResponse } from "next/server";

import { forwardedClientAddress } from "helpers/clientAddress";
import { answerOf, callAuthApi, readObject } from "helpers/emailAccount.server";
import { refuseCrossSite } from "helpers/requestProtection.server";

/**
 * Sets a new password with a reset link: `{ token, password }`, the token
 * read by the /reset-password page from the link's fragment. No session, so
 * only the Origin is checked, as for login. Both go to the auth API
 * (directly, with the browser's address for its rate limit) and nowhere
 * else: neither is ever logged, and a refusal never echoes them. The auth
 * API checks the password rules before it looks at the token (422 with
 * their own messages, the link still usable), then answers 200, the one
 * fixed 400 for any link that resets nothing, or 429 with Retry-After; 502
 * when it could not be asked. Signs nobody in: no cookie is set.
 */
export async function POST(req: Request) {
  const refusal = await refuseCrossSite(req, { session: "ignore" });
  if (refusal) return refusal;
  const body = await readObject(req);
  const token = body?.token;
  const password = body?.password;
  if (typeof password !== "string")
    return NextResponse.json(
      { message: "Invalid password", fields: [{ path: "password", msg: "Invalid password" }] },
      { status: 422 }
    );
  // A token that cannot be one is the same fixed answer, without a call.
  if (typeof token !== "string" || !EMAIL_TOKEN_PATTERN.test(token))
    return NextResponse.json({ message: INVALID_RESET_LINK_MESSAGE }, { status: 400 });
  return answerOf(
    await callAuthApi((api) => api.resetPassword({ body: { token, password } }), {
      clientAddress: forwardedClientAddress(req.headers),
    })
  );
}
