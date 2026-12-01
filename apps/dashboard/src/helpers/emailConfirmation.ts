/**
 * Asking for a new confirmation link from the dashboard (email step 4). The
 * dashboard calls the Next client's own route on the same origin,
 * POST /api/email/resend, with the session's CSRF token (as every
 * state-changing call of the dashboard does); it never calls the auth API
 * and never holds a token. A 401 (the access token ran out) is answered by
 * one renewal of the session and one retry.
 */
import { csrfJsonHeaders } from "contexts/AuthContext/session-management";
import { renewSessionOnce } from "sdks/sessionRenewal";

export const EMAIL_RESEND_ROUTE = "/api/email/resend";

export type ResendResult = { ok: boolean; message: string };

const CONNECTION_MESSAGE = "The request could not be sent: check your connection and try again.";
const SIGNED_OUT_MESSAGE = "Your session has ended. Please sign in again.";
const FAILED_MESSAGE = "The link could not be sent right now. Please try again in a moment.";

const send = () =>
  fetch(EMAIL_RESEND_ROUTE, {
    method: "POST",
    credentials: "same-origin",
    headers: csrfJsonHeaders(),
    body: JSON.stringify({ purpose: "email-confirmation" }),
  });

const messageOf = async (response: Response) => {
  try {
    const body = (await response.json()) as { message?: unknown } | null;
    return typeof body?.message === "string" && body.message ? body.message : null;
  } catch {
    return null;
  }
};

/** "in 1 minute", "in 12 minutes", from a Retry-After header in seconds. */
const retryText = (header: string | null) => {
  const seconds = Number(header);
  if (!Number.isFinite(seconds) || seconds <= 0) return "later";
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `in ${minutes} minute${minutes === 1 ? "" : "s"}`;
};

/** Sends the signed-in account's confirmation link again. */
export const resendConfirmationLink = async (): Promise<ResendResult> => {
  try {
    let response = await send();
    if (response.status === 401 && (await renewSessionOnce())) response = await send();
    if (response.ok) return { ok: true, message: (await messageOf(response)) ?? "Check your inbox." };
    if (response.status === 429)
      return {
        ok: false,
        message: `Too many requests for now. Please try again ${retryText(response.headers.get("Retry-After"))}.`,
      };
    if (response.status === 401) return { ok: false, message: SIGNED_OUT_MESSAGE };
    return { ok: false, message: (await messageOf(response)) ?? FAILED_MESSAGE };
  } catch {
    return { ok: false, message: CONNECTION_MESSAGE };
  }
};
