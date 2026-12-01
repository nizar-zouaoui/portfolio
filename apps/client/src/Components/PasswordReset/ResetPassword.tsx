"use client";
import { ReactNode, useEffect, useRef, useState } from "react";

import { RESET_PASSWORD_PATH } from "@nizar-repo/auth-types/security/passwordReset";
import { NewPasswordForm, NewPasswordValues } from "@nizar-repo/authenticator";

import { clearTokenFromAddressBar, takeTokenFromAddressBar } from "helpers/linkToken";
import { isInvalidResetLink, resetPassword, waitText } from "helpers/passwordReset";

type State =
  | { kind: "reading" }
  | { kind: "no-token" }
  /** A token is in memory; nothing is sent until the form is submitted. */
  | { kind: "ready"; error?: string }
  | { kind: "done" }
  | { kind: "failed"; message: string };

// As soon as this page's code loads, the token leaves the address bar.
if (typeof window !== "undefined" && window.location.pathname === RESET_PASSWORD_PATH)
  clearTokenFromAddressBar();

const Card = ({ children }: { children: ReactNode }) => (
  <section className="unified-card p-8 space-y-4">{children}</section>
);

const Text = ({ children }: { children: ReactNode }) => (
  <p className="text-gray-700 dark:text-gray-300">{children}</p>
);

const linkClass = "text-primary-600 dark:text-primary-400 font-medium";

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
    setState({ kind: "ready", error: result.fields.password ?? result.message });
  };

  if (state.kind === "reading") return <Card>{null}</Card>;

  if (state.kind === "ready")
    return (
      <Card>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Choose a new password</h2>
        <Text>
          Once it is saved, every device signed in to your account is signed out, and you sign in
          with the new password.
        </Text>
        {state.error && (
          <p role="alert" className="text-sm text-error-700 dark:text-error-300">
            {state.error}
          </p>
        )}
        <NewPasswordForm onSubmit={submit} loading={busy} />
      </Card>
    );

  if (state.kind === "done")
    return (
      <Card>
        <div role="status">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Your password has been changed</h2>
        </div>
        <Text>Every device was signed out. Sign in with your new password.</Text>
        <a href="/login" className={linkClass}>
          Sign in
        </a>
      </Card>
    );

  if (state.kind === "failed")
    return (
      <Card>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">This link did not work</h2>
        <p role="alert" className="text-error-700 dark:text-error-300">
          {state.message}
        </p>
        <a href="/forgot-password" className={linkClass}>
          Ask for a new link
        </a>
      </Card>
    );

  // No token.
  return (
    <Card>
      <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Open the link from your email</h2>
      <Text>
        This page sets a new password with the link we email you. Open that link to come back here,
        or ask for a link if you do not have one.
      </Text>
      <a href="/forgot-password" className={linkClass}>
        Ask for a reset link
      </a>
    </Card>
  );
};

export default ResetPassword;
