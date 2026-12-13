"use client";
import { useEffect, useRef, useState } from "react";

import { APP_NAME, Button, ButtonLink, PageMessage } from "@nizar-repo/ui";
import { useAuth } from "Contexts/AuthContext";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import {
  clearTokenFromAddressBar,
  confirmEmail,
  LinkPurpose,
  resendEmailLink,
  takeTokenFromAddressBar,
} from "helpers/emailConfirmation";
import { loginHref, returnPathFrom } from "helpers/returnPath";

import { CONFIRM_EMAIL_PAGE } from "./paths";

type State =
  | { kind: "reading" }
  | { kind: "no-token" }
  /** A token is in memory; nothing is sent until the visitor presses the button. */
  | { kind: "ready" }
  | { kind: "confirming" }
  | { kind: "confirmed"; purpose: LinkPurpose }
  | { kind: "failed"; message: string };

// As soon as this page's code loads (before the session is even known),
// the token leaves the address bar.
if (typeof window !== "undefined" && window.location.pathname === CONFIRM_EMAIL_PAGE)
  clearTokenFromAddressBar();

/**
 * "Send the link again" / "Send me a new link" with its answer: the auth
 * API's one message whether or not a link was sent, or why it could not be
 * asked. The answer is shown under the buttons, in the card (PageMessage's
 * status line).
 */
const useResend = () => {
  const [sending, setSending] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const send = async () => {
    setSending(true);
    setAnswer(null);
    const result = await resendEmailLink("email-confirmation");
    setSending(false);
    setAnswer(result.ok ? result.value.message : result.message);
  };
  return { sending, answer, send: () => void send() };
};

/**
 * The confirmation page's content (flow f01, steps 03 to 05, and f05-03).
 *
 * With a link's token: the token is read from the fragment in the browser,
 * removed from the address bar at once (history.replaceState, before
 * anything else happens, so it is not kept in the history, a bookmark or a
 * screenshot of the address bar) and kept in memory. Nothing is sent by
 * itself: the page says what will happen and posts the token to
 * /api/email/confirm only when the visitor presses "Confirm this email
 * address". A mail scanner that opens links and runs the page, or someone
 * clicking out of habit, confirms nothing. The token never goes into a query
 * string, a log or analytics. A signed-in session is renewed after a
 * confirmation, so the page knows the new state without signing in again.
 *
 * Without a token: "check your inbox" for a signed-in account that is not
 * confirmed yet (right after sign-up), with the button for a new link.
 */
const ConfirmEmail = () => {
  const { claims, userData, refreshSession } = useAuth();
  const searchParams = useSearchParams();
  const next = returnPathFrom(new URLSearchParams(searchParams?.toString() ?? ""));
  const [state, setState] = useState<State>({ kind: "reading" });
  const resend = useResend();
  // The token, in memory only, taken once per page load (even if React
  // runs effects twice).
  const token = useRef<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    token.current = takeTokenFromAddressBar();
    setState({ kind: token.current ? "ready" : "no-token" });
  }, []);

  const confirm = async () => {
    const value = token.current;
    if (!value) return;
    // Used once: a second press sends nothing.
    token.current = null;
    setState({ kind: "confirming" });
    const result = await confirmEmail(value);
    if (!result.ok) {
      setState({ kind: "failed", message: result.message });
      return;
    }
    setState({ kind: "confirmed", purpose: result.value.purpose });
    // Signed in here? The renewed session carries the confirmed state.
    if (claims || userData) await refreshSession();
  };

  const signedIn = Boolean(claims || userData);
  const onward = (
    <ButtonLink as={Link} href={next ?? "/doctors"}>
      {next ? "Continue" : "Find a dentist"}
    </ButtonLink>
  );
  const signIn = (path: string | null) => (
    <ButtonLink as={Link} href={loginHref(path)}>
      Sign in
    </ButtonLink>
  );

  if (state.kind === "reading") return null;

  if (state.kind === "ready" || state.kind === "confirming")
    return (
      <PageMessage
        icon="mail"
        headingLevel={2}
        title="Confirm your email address"
        text={
          <>
            This link confirms the email address of a {APP_NAME} account: the address of a new account, or a new
            address the account asked for. Once confirmed, the account can book online, be linked to a patient
            record, and apply as a dentist.
            <br />
            <br />
            <strong>
              Confirm only if you created the {APP_NAME} account yourself (or asked for this change of address). If
              you did not, close this page: nothing happens without the button.
            </strong>
          </>
        }
        actions={
          <Button
            type="button"
            loading={state.kind === "confirming"}
            loadingLabel="Confirming..."
            onClick={() => void confirm()}
          >
            Confirm this email address
          </Button>
        }
        status={state.kind === "confirming" ? "Confirming your email address..." : undefined}
      />
    );

  if (state.kind === "confirmed") {
    const change = state.purpose === "email-change";
    return (
      <PageMessage
        tone="success"
        headingLevel={2}
        role="status"
        title={change ? "Your new email address is confirmed" : "Your email address is confirmed"}
        text={
          change
            ? "From now on, sign in with your new address."
            : "You can now book appointments online, have your account linked to your patient record, and apply as a dentist."
        }
        actions={signedIn ? onward : signIn(next)}
      />
    );
  }

  if (state.kind === "failed")
    return (
      <PageMessage
        tone="error"
        headingLevel={2}
        role="alert"
        title="This link did not work"
        text={state.message}
        foot={signedIn ? undefined : "Sign in to ask for a new link."}
        actions={
          signedIn ? (
            <Button type="button" loading={resend.sending} loadingLabel="Sending..." onClick={resend.send}>
              Send me a new link
            </Button>
          ) : (
            signIn(CONFIRM_EMAIL_PAGE)
          )
        }
        status={resend.answer}
      />
    );

  // No token.
  if (signedIn && claims?.emailConfirmed === false)
    return (
      <PageMessage
        icon="mail"
        headingLevel={2}
        title="Check your inbox"
        text={
          <>
            We sent a confirmation link to <strong>{userData?.email ?? claims.email}</strong>. Open it to confirm
            your address; it works once, for a limited time. You can open it in any browser.
          </>
        }
        foot="Until then you can look around, but you cannot book online, have your account linked to your patient record, or apply as a dentist."
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              loading={resend.sending}
              loadingLabel="Sending..."
              onClick={resend.send}
            >
              Send the link again
            </Button>
            {onward}
          </>
        }
        status={resend.answer}
      />
    );

  if (signedIn)
    return <PageMessage tone="success" headingLevel={2} title="Your email address is confirmed" actions={onward} />;

  return (
    <PageMessage
      icon="mail"
      headingLevel={2}
      title="Open the link from your email"
      text="Open the link from the email we sent you to confirm your address. To ask for a new link, sign in."
      actions={signIn(CONFIRM_EMAIL_PAGE)}
    />
  );
};

export default ConfirmEmail;
