/**
 * The browser's side of the password reset. It calls this app's own routes
 * only (the auth API is never called from the browser), with no session:
 * - /api/password/forgot: asks for a reset link for an email;
 * - /api/password/reset: sets a new password with a link's token.
 *
 * A reset link carries its token in the fragment (helpers/linkToken). The
 * reset page takes it out of the address bar at once, keeps it in memory,
 * and posts it in a body, together with the new password, only when the
 * form is submitted, with no Referer.
 */
import {
  FORGOT_PASSWORD_MESSAGE,
  INVALID_RESET_LINK_MESSAGE,
} from "@nizar-repo/auth-types/security/passwordReset";

import { type Failure, toFailure } from "./patientClient";

export { FORGOT_PASSWORD_MESSAGE, INVALID_RESET_LINK_MESSAGE };

export const PASSWORD_FORGOT_ROUTE = "/api/password/forgot";
export const PASSWORD_RESET_ROUTE = "/api/password/reset";

/** A failure, with the wait a 429 asks for (Retry-After, in seconds). */
export type PasswordFailure = Failure & { retryAfterSeconds?: number };
export type PasswordResult = { ok: true; value: { message: string } } | PasswordFailure;

const CONNECTION_MESSAGE = "The request could not be sent: check your connection and try again.";

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
};

const post = async (url: string, body: unknown): Promise<PasswordResult> => {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      // Nothing of the page's address goes along in a Referer header.
      referrerPolicy: "no-referrer",
    });
    const answer = await readJson(response);
    if (!response.ok) {
      const failure = toFailure(response.status, answer);
      const retryAfter = Number(response.headers.get("Retry-After"));
      return Number.isFinite(retryAfter) && retryAfter > 0
        ? { ...failure, retryAfterSeconds: retryAfter }
        : failure;
    }
    const message = (answer as { message?: unknown } | undefined)?.message;
    return { ok: true, value: { message: typeof message === "string" ? message : "" } };
  } catch {
    return { ok: false, status: 0, message: CONNECTION_MESSAGE, fields: {} };
  }
};

/** Asks for a reset link; the answer is the same whether an account uses the email or not. */
export const forgotPassword = async (email: string): Promise<PasswordResult> => {
  const result = await post(PASSWORD_FORGOT_ROUTE, { email });
  return result.ok
    ? { ...result, value: { message: result.value.message || FORGOT_PASSWORD_MESSAGE } }
    : result;
};

/** Sets a new password with a link's token. Signs nobody in. */
export const resetPassword = (token: string, password: string): Promise<PasswordResult> =>
  post(PASSWORD_RESET_ROUTE, { token, password });

/** Whether a failed reset is the one answer to a link that resets nothing. */
export const isInvalidResetLink = (failure: { status: number; message: string }) =>
  failure.status === 400 && failure.message === INVALID_RESET_LINK_MESSAGE;

/** "in 12 minutes" for a Retry-After in seconds. */
export const waitText = (seconds: number | undefined) => {
  if (!seconds) return "later";
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `in ${minutes} minute${minutes === 1 ? "" : "s"}`;
};
