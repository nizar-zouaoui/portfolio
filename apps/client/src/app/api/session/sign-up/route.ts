import { forwardedClientAddress } from "helpers/clientAddress";
import { refuseCrossSite } from "helpers/requestProtection.server";
import { signIn } from "helpers/session-management";
import { readCredentials, signInAnswer } from "helpers/session-management/signInRoute";

/**
 * Sign-up: `{ email, username, password }` (the password as typed). The
 * Next server creates the account at the auth API (which always makes a
 * USER account), sets the session cookies and answers 201
 * `{ success, userData, claims }`, never a token. A refusal is the auth
 * API's status and message (400 for a used email, 422, 429 with
 * Retry-After); 502 when it could not be asked. Only the site's own pages
 * may call it (Origin). The dentist's application is sent afterwards by the
 * page, to /api/application, with the new session.
 */
export async function POST(req: Request) {
  const refusal = await refuseCrossSite(req, { session: "ignore" });
  if (refusal) return refusal;
  const credentials = await readCredentials(req, "sign-up");
  if (!credentials.ok) return credentials.response;
  const result = await signIn(credentials.body, forwardedClientAddress(req.headers));
  return signInAnswer(result);
}
