import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import type { SessionClaims } from "@nizar-repo/auth-types/security/claims";
import { useSessionClaims } from "Contexts/AuthContext";

import { claimsOpenDashboard } from "helpers/dashboardAccess";
import { renewSession, SESSION_RENEWED_EVENT, SESSION_ROUTE } from "helpers/sessionFetch";

import { useAuthStatus } from "./useAuthStatus";

/**
 * What a page may offer for the dashboard:
 * - "unknown": not known yet (before the first check, or the signed-in
 *   account's role is still being asked): offer nothing.
 * - "signed-out": no session.
 * - "allowed": the signed-in account's role opens the dashboard.
 * - "refused": signed in, but a patient or a dentist not approved yet.
 */
export type DashboardEntry = "unknown" | "signed-out" | "allowed" | "refused";

/** The session's claims as the server sees them now: GET reads the cookie, a renewal fills an expired one. */
const askServerForClaims = async (): Promise<SessionClaims | null> => {
  try {
    const response = await fetch(SESSION_ROUTE, { method: "GET" });
    if (response.ok) {
      const body = (await response.json()) as { claims?: SessionClaims | null } | null;
      if (body?.claims) return body.claims;
    }
    // The access token expired (only the refresh cookie is left): renew it.
    const renewed = await renewSession();
    return (renewed?.claims as SessionClaims | null | undefined) ?? null;
  } catch {
    return null;
  }
};

/**
 * Whether to offer the dashboard to the visitor. The role is the server's
 * view of the session (/api/session, the verified httpOnly token read on the
 * server; no token reaches the page), never a value the page can set. Inside
 * an AuthProvider its claims are used; elsewhere (the public pages) they are
 * asked once per sign-in. Every renewal (SESSION_RENEWED_EVENT: a 401 retry,
 * the application page's "Open the dashboard") replaces them, so a role that
 * changed appears without signing out. A failed question offers nothing.
 * `useSessionView` is the same single question with the username too, for the
 * navbar's name button: one request answers both.
 */
export const useSessionView = (): {
  entry: DashboardEntry;
  /** The account's username when known, else null (never a guess). */
  username: string | null;
  email: string | null;
} => {
  const hasSession = useAuthStatus();
  const contextClaims = useSessionClaims();
  // False while rendering on the server and hydrating, true after.
  const checked = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [asked, setAsked] = useState<SessionClaims | null>(null);
  // Counts the renewals seen: an answer to a question sent before one is stale.
  const renewals = useRef(0);

  useEffect(() => {
    if (!hasSession) return;
    let cancelled = false;
    const seen = renewals.current;
    void askServerForClaims().then((claims) => {
      if (!cancelled && renewals.current === seen) setAsked(claims);
    });
    return () => {
      cancelled = true;
      // Whatever was known belongs to the session that ended.
      setAsked(null);
    };
  }, [hasSession]);

  useEffect(() => {
    const onRenewed = (event: Event) => {
      const detail = (event as CustomEvent<{ claims?: SessionClaims | null }>).detail;
      renewals.current += 1;
      setAsked(detail?.claims ?? null);
    };
    window.addEventListener(SESSION_RENEWED_EVENT, onRenewed);
    return () => window.removeEventListener(SESSION_RENEWED_EVENT, onRenewed);
  }, []);

  const claims = contextClaims ?? asked;
  const username = claims?.username ?? null;
  const email = claims?.email ?? null;
  if (!checked) return { entry: "unknown", username: null, email: null };
  if (!hasSession) return { entry: "signed-out", username: null, email: null };
  if (!claims) return { entry: "unknown", username, email };
  return { entry: claimsOpenDashboard(claims) ? "allowed" : "refused", username, email };
};

/** Only the dashboard part of `useSessionView`. */
const useDashboardEntry = (): DashboardEntry => useSessionView().entry;

export default useDashboardEntry;
