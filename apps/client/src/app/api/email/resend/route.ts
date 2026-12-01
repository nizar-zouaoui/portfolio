import { NextResponse } from "next/server";

import { sessionToken } from "helpers/applications.server";
import { forwardedClientAddress } from "helpers/clientAddress";
import { answerOf, callAuthApi, readObject } from "helpers/emailAccount.server";
import { refuseCrossSite } from "helpers/requestProtection.server";

const NOT_SIGNED_IN = { message: "Sign in to ask for a new link" };

/**
 * Sends the signed-in account's link again: `{ purpose? }`, either
 * "email-confirmation" (the default: its address) or "email-change" (its
 * pending new address). The auth API answers the same 202 whether or not a
 * link was sent; 429 with Retry-After once the limit is reached.
 */
export async function POST(req: Request) {
  const refusal = await refuseCrossSite(req);
  if (refusal) return refusal;
  const token = await sessionToken();
  if (!token) return NextResponse.json(NOT_SIGNED_IN, { status: 401 });
  const body = await readObject(req);
  const purpose = body?.purpose === "email-change" ? "email-change" : "email-confirmation";
  return answerOf(
    await callAuthApi(
      (api) => api.resendEmailLink({ body: { purpose } }),
      { accessToken: token, clientAddress: forwardedClientAddress(req.headers) },
      202
    )
  );
}
