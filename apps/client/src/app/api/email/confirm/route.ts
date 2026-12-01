import { EMAIL_TOKEN_PATTERN, INVALID_EMAIL_LINK_MESSAGE } from "@nizar-repo/auth-types/security/emailConfirmation";

import { NextResponse } from "next/server";

import { forwardedClientAddress } from "helpers/clientAddress";
import { answerOf, callAuthApi, readObject } from "helpers/emailAccount.server";
import { refuseCrossSite } from "helpers/requestProtection.server";

/**
 * Uses a one-time email link: `{ token }`, read by the /confirm-email page
 * from the link's fragment. No session needed (the link may be opened in
 * another browser), so only the Origin is checked, as for login. The token
 * goes to the auth API (directly, with the browser's address for its rate
 * limit) and nowhere else: it is never logged. Answers `{ purpose }` (200),
 * the one fixed 400 for any link that confirms nothing, 429 with
 * Retry-After, or 502 when the auth API could not be asked.
 */
export async function POST(req: Request) {
  const refusal = await refuseCrossSite(req, { session: "ignore" });
  if (refusal) return refusal;
  const body = await readObject(req);
  const token = body?.token;
  // A token that cannot be one is the same fixed answer, without a call.
  if (typeof token !== "string" || !EMAIL_TOKEN_PATTERN.test(token))
    return NextResponse.json({ message: INVALID_EMAIL_LINK_MESSAGE }, { status: 400 });
  return answerOf(
    await callAuthApi((api) => api.confirmEmail({ body: { token } }), {
      clientAddress: forwardedClientAddress(req.headers),
    })
  );
}
