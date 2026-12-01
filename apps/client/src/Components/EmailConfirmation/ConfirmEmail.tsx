"use client";
import { ReactNode, useEffect, useRef, useState } from "react";

import { APP_NAME, Button } from "@nizar-repo/ui";
import { useAuth } from "Contexts/AuthContext";

import Link from "next/link";
import { useSearchParams } from "next/navigation";

import {
  clearTokenFromAddressBar,
  confirmEmail,
  LinkPurpose,
  takeTokenFromAddressBar,
} from "helpers/emailConfirmation";
import { loginHref, returnPathFrom } from "helpers/returnPath";

import { CONFIRM_EMAIL_PAGE } from "./paths";
import ResendLink from "./ResendLink";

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

const Card = ({ children }: { children: ReactNode }) => (
  <section className="unified-card p-8 space-y-4">{children}</section>
);

const Text = ({ children }: { children: ReactNode }) => (
  <p className="text-gray-700 dark:text-gray-300">{children}</p>
);

const linkClass = "text-primary-600 dark:text-primary-400 font-medium";

/**
 * The confirmation page's content.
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
  const onward = next ?? "/doctors";

  if (state.kind === "reading") return <Card>{null}</Card>;

  if (state.kind === "ready")
    return (
      <Card>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Confirm your email address</h2>
        <Text>
          This link confirms the email address of a {APP_NAME} account: the address of a new account, or
          a new address the account asked for. Once confirmed, the account can book online, be linked
          to a patient record, and apply as a dentist.
        </Text>
        <p className="font-medium text-gray-900 dark:text-white">
          Confirm only if you created the {APP_NAME} account yourself (or asked for this change of
          address). If you did not, close this page: nothing happens without the button.
        </p>
        <Button type="button" variant="primary" onClick={() => void confirm()}>
          Confirm this email address
        </Button>
      </Card>
    );

  if (state.kind === "confirming")
    return (
      <Card>
        <p role="status" className="text-gray-700 dark:text-gray-300">
          Confirming your email address...
        </p>
      </Card>
    );

  if (state.kind === "confirmed")
    return (
      <Card>
        <div role="status">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            {state.purpose === "email-change"
              ? "Your new email address is confirmed"
              : "Your email address is confirmed"}
          </h2>
        </div>
        <Text>
          {state.purpose === "email-change"
            ? "From now on, sign in with your new address."
            : "You can now book appointments online, have your account linked to your patient record, and apply as a dentist."}
        </Text>
        {signedIn ? (
          <Link href={onward} className={linkClass}>
            {next ? "Continue" : "Find a dentist"}
          </Link>
        ) : (
          <a href={loginHref(next)} className={linkClass}>
            Sign in
          </a>
        )}
      </Card>
    );

  if (state.kind === "failed")
    return (
      <Card>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">This link did not work</h2>
        <p role="alert" className="text-error-700 dark:text-error-300">
          {state.message}
        </p>
        {signedIn ? (
          <ResendLink label="Send me a new link" />
        ) : (
          <Text>
            <a href={loginHref(CONFIRM_EMAIL_PAGE)} className={linkClass}>
              Sign in
            </a>{" "}
            to ask for a new link.
          </Text>
        )}
      </Card>
    );

  // No token.
  if (signedIn && claims?.emailConfirmed === false)
    return (
      <Card>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Check your inbox</h2>
        <Text>
          We sent a confirmation link to <strong>{userData?.email ?? claims.email}</strong>. Open it to
          confirm your address; it works once, for a limited time. You can open it in any browser.
        </Text>
        <Text>
          Until then you can look around, but you cannot book online, have your account linked to
          your patient record, or apply as a dentist.
        </Text>
        <ResendLink />
        <Link href={onward} className={linkClass}>
          {next ? "Continue" : "Find a dentist"}
        </Link>
      </Card>
    );

  if (signedIn)
    return (
      <Card>
        <Text>Your email address is confirmed.</Text>
        <Link href={onward} className={linkClass}>
          {next ? "Continue" : "Find a dentist"}
        </Link>
      </Card>
    );

  return (
    <Card>
      <Text>
        Open the link from the email we sent you to confirm your address. To ask for a new link,{" "}
        <a href={loginHref(CONFIRM_EMAIL_PAGE)} className={linkClass}>
          sign in
        </a>
        .
      </Text>
    </Card>
  );
};

export default ConfirmEmail;
