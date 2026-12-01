import { NextResponse } from "next/server";

import { sessionToken } from "helpers/applications.server";
import { forwardedClientAddress } from "helpers/clientAddress";
import { answerOf, callAuthApi, readObject } from "helpers/emailAccount.server";
import { NOT_SIGNED_IN_PROFILE as NOT_SIGNED_IN } from "helpers/patientApi.server";
import { refuseCrossSite } from "helpers/requestProtection.server";

/** The auth API's own limits on these fields. */
const MAX_EMAIL = 320;
const MAX_PASSWORD = 1024;

const text = (value: unknown, max: number) =>
  typeof value === "string" && value.length > 0 && value.length <= max ? value : undefined;

/**
 * Asks to change the account's address: `{ email, currentPassword }`. Only
 * these two fields go on (PATCH /users/me of the auth API, directly, with
 * the browser's address: a wrong password counts like a failed login). The
 * new address waits for its own confirmation link; the login address does
 * not change yet. Answers `{ success }` (200), or the auth API's refusal
 * (403 wrong password, 400 address taken, 422, 429 with Retry-After).
 */
export async function POST(req: Request) {
  const refusal = await refuseCrossSite(req);
  if (refusal) return refusal;
  const token = await sessionToken();
  if (!token) return NextResponse.json(NOT_SIGNED_IN, { status: 401 });
  const body = await readObject(req);
  const email = text(body?.email, MAX_EMAIL);
  const currentPassword = text(body?.currentPassword, MAX_PASSWORD);
  if (!email || !currentPassword)
    return NextResponse.json(
      { message: "Enter the new address and your current password" },
      { status: 400 }
    );
  const answer = await callAuthApi(
    (api) => api.editMe({ body: { email, currentPassword } }),
    { accessToken: token, clientAddress: forwardedClientAddress(req.headers) }
  );
  if (answer.status !== 200) return answerOf(answer);
  return NextResponse.json({ success: true });
}

/** Cancels the pending change of address (its link stops working). */
export async function DELETE(req: Request) {
  const refusal = await refuseCrossSite(req);
  if (refusal) return refusal;
  const token = await sessionToken();
  if (!token) return NextResponse.json(NOT_SIGNED_IN, { status: 401 });
  const answer = await callAuthApi((api) => api.cancelPendingEmail(), {
    accessToken: token,
    clientAddress: forwardedClientAddress(req.headers),
  });
  if (answer.status !== 200) return answerOf(answer);
  return NextResponse.json({ success: true });
}
