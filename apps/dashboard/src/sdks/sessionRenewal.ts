/**
 * Renewing the session (the access token lives 15 minutes). The dashboard
 * holds no token: it asks the Next client's PUT /api/session, which renews
 * with the httpOnly refresh cookie and sets a new httpOnly access cookie.
 * Calls that need a renewal at the same time share one.
 *
 * When the access token expires is known from the claims the session routes
 * answer (`accessTokenExpiresAt`), so a call can be preceded by a renewal
 * instead of failing first (the browser logs every 401 as a console error).
 */
import type { SessionClaims } from "@nizar-repo/auth-types/security/claims";
import { csrfJsonHeaders } from "contexts/AuthContext/session-management";

let renewing: Promise<boolean> | null = null;
let accessExpiresAt: number | null = null;

type ClaimsListener = (claims: SessionClaims | null) => void;
let onClaims: ClaimsListener = () => {};

/** Who to tell about the claims of a renewal made by a call (the AuthProvider). */
export const setClaimsListener = (listener: ClaimsListener) => {
  onClaims = listener;
};

/** Remembers when the current access token expires (from the claims), or forgets it. */
export const rememberClaims = (claims: SessionClaims | null | undefined) => {
  const time = claims ? Date.parse(claims.accessTokenExpiresAt) : NaN;
  accessExpiresAt = Number.isNaN(time) ? null : time;
};

/** When the current access token expires (ms since the epoch), or null when unknown. */
export const accessTokenExpiresAt = () => accessExpiresAt;

export const renewSessionOnce = (): Promise<boolean> => {
  renewing ??= fetch("/api/session", {
    method: "PUT",
    headers: csrfJsonHeaders(),
  })
    .then(async (response) => {
      if (!response.ok) return false;
      const body = (await response.json()) as {
        sessionStatus?: unknown;
        claims?: SessionClaims | null;
      } | null;
      if (body?.sessionStatus !== "SESSION_UPDATED") return false;
      rememberClaims(body.claims);
      onClaims(body.claims ?? null);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      renewing = null;
    });
  return renewing;
};

type SessionLostListener = () => void;
let onSessionLost: SessionLostListener = () => {};

/**
 * Who to tell when a 401 could not be fixed by a renewal (the session is
 * over): the AuthProvider, which then shows the login page.
 */
export const setSessionLostListener = (listener: SessionLostListener) => {
  onSessionLost = listener;
};

export const sessionLost = () => {
  accessExpiresAt = null;
  onSessionLost();
};
