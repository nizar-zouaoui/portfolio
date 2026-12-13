"use client";
import { useEffect, useRef, useState } from "react";

import { RESET_PASSWORD_PATH } from "@nizar-repo/auth-types/security/passwordReset";
import { NewPasswordForm, NewPasswordValues } from "@nizar-repo/authenticator";
import { ButtonLink, PageMessage } from "@nizar-repo/ui";

import Link from "next/link";

import { clearTokenFromAddressBar, takeTokenFromAddressBar } from "helpers/linkToken";
import { isInvalidResetLink, resetPassword, waitText } from "helpers/passwordReset";

type State =
  | { kind: "reading" }
  | { kind: "no-token" }
  /** A token is in memory; nothing is sent until the form is submitted. */
  | { kind: "ready"; error?: string; fieldErrors?: { password: true } }
  | { kind: "done" }
  | { kind: "failed"; message: string };

// As soon as this page's code loads, the token leaves the address bar.
if (typeof window !== "undefined" && window.location.pathname === RESET_PASSWORD_PATH)
  clearTokenFromAddressBar();

/**
 * The password reset page's content.
 *
 * With a link's token: the token is read from the fragment in the browser,
 * removed from the address bar at once (history.replaceState) and kept in
 * memory. The page shows the new-password form with the sign-up form's
 * rules and messages, and posts the token with the new password to
 * /api/password/reset only when the form is submitted. A password the API
 * refuses keeps the token for another try (the link is not used by it); a
 * success or a link that resets nothing forgets it.
 *
 * Success says to sign in with the new password (the reset signs nobody in
 * and signed every device out). The one failure of a link offers a new
 * one. Without a token: what the page is for, and a link to ask for one.
 */
const ResetPassword = () => {
  const [state, setState] = useState<State>({ kind: "reading" });
  const [busy, setBusy] = useState(false);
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

  const submit = async ({ password }: NewPasswordValues) => {
    const value = token.current;
    if (!value || busy) return;
    setBusy(true);
    const result = await resetPassword(value, password);
    setBusy(false);
    if (result.ok) {
      token.current = null;
      setState({ kind: "done" });
      return;
    }
    if (isInvalidResetLink(result)) {
      token.current = null;
      setState({ kind: "failed", message: result.message });
      return;
    }
    if (result.status === 429) {
      setState({
        kind: "ready",
        error: `Too many attempts from your network for now. Please try again ${waitText(result.retryAfterSeconds)}.`,
      });
      return;
    }
    // A password the API refused (its rules), or the service unreachable:
    // the link was not used, so the form stays.
    const refusedPassword = result.fields.password;
    setState(
      refusedPassword
        ? { kind: "ready", error: refusedPassword, fieldErrors: { password: true } }
        : { kind: "ready", error: result.message }
    );
  };

  if (state.kind === "reading") return null;

  if (state.kind === "ready")
    return (
      <NewPasswordForm
        onSubmit={submit}
        loading={busy}
        description="Once it is saved, every device signed in to your account is signed out, and you sign in with the new password."
        error={state.error}
        fieldErrors={state.fieldErrors}
      />
    );

  if (state.kind === "done")
    return (
      <PageMessage
        tone="success"
        headingLevel={2}
        role="status"
        title="Your password has been changed"
        text="Every device was signed out. Sign in with your new password."
        actions={
          <ButtonLink as={Link} href="/login">
            Sign in
          </ButtonLink>
        }
      />
    );

  if (state.kind === "failed")
    return (
      <PageMessage
        tone="error"
        headingLevel={2}
        role="alert"
        title="This link did not work"
        text={state.message}
        actions={
          <ButtonLink as={Link} href="/forgot-password">
            Ask for a new link
          </ButtonLink>
        }
      />
    );

  // No token.
  return (
    <PageMessage
      icon="mail"
      headingLevel={2}
      title="Open the link from your email"
      text="To choose a new password, open the link in the email we sent you. If you have no link, ask for one."
      actions={
        <ButtonLink as={Link} href="/forgot-password">
          Ask for a reset link
        </ButtonLink>
      }
    />
  );
};

export default ResetPassword;
