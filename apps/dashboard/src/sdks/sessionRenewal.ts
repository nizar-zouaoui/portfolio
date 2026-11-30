/**
 * Renewing the session after an API answered 401 (the access token, which
 * lives 15 minutes, expired). The dashboard cannot read the refresh token:
 * it asks the Next client's PUT /api/session, which renews with the httpOnly
 * refresh cookie and sets a new API_TOKEN cookie. Calls that get a 401 at
 * the same time share one renewal.
 */
let renewing: Promise<boolean> | null = null;

export const renewSessionOnce = (): Promise<boolean> => {
  renewing ??= fetch("/api/session", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
  })
    .then(async (response) => {
      if (!response.ok) return false;
      const body = (await response.json()) as { sessionStatus?: unknown } | null;
      return body?.sessionStatus === "SESSION_UPDATED";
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

export const sessionLost = () => onSessionLost();
