/**
 * The dashboard's side of the session. The session is the Next client's
 * (both apps share one origin behind the gateway): its /api/session routes
 * sign in at the auth API from the server and keep both tokens in httpOnly
 * cookies that no script, this one included, can read. The dashboard sends
 * credentials and receives what it may know (email, username, claims),
 * never a token; state-changing calls carry the session's CSRF token from
 * the readable CSRF_TOKEN cookie.
 */
import type { SessionClaims } from "@nizar-repo/auth-types/security/claims";
import {
  AUTH_STATUS_COOKIE,
  CSRF_HEADER,
  CSRF_TOKEN_COOKIE,
} from "@nizar-repo/auth-types/security/cookies";

import { SESSION_ROUTE_ERROR } from "helpers/generateApiMessage";

export enum SESSION_STATUS {
  SESSION_UPDATED = "SESSION_UPDATED",
  SESSION_DELETED = "SESSION_DELETED",
  /** The auth API could not be asked: the session was not renewed, nor ended. */
  SESSION_UNAVAILABLE = "SESSION_UNAVAILABLE",
}

export type UserDataAnswer = { email: string; username: string };

export type UpdateSessionResult =
  | {
      sessionStatus: SESSION_STATUS.SESSION_UPDATED;
      userData: UserDataAnswer;
      claims: SessionClaims | null;
    }
  | {
      sessionStatus: SESSION_STATUS.SESSION_DELETED | SESSION_STATUS.SESSION_UNAVAILABLE;
      userData: null;
      claims?: null;
    };

/** What a successful login answers. */
export type LoginAnswer = { userData: UserDataAnswer; claims: SessionClaims | null };

/** The session's CSRF token from its readable cookie, or null. */
export const readCsrfToken = (): string | null => {
  for (const pair of document.cookie.split(";")) {
    const [name, ...rest] = pair.trim().split("=");
    if (name === CSRF_TOKEN_COOKIE) return rest.join("=") || null;
  }
  return null;
};

/** Headers of a state-changing call to the session routes: JSON and the CSRF token. */
export const csrfJsonHeaders = (): Record<string, string> => {
  const csrf = readCsrfToken();
  return { "Content-Type": "application/json", ...(csrf && { [CSRF_HEADER]: csrf }) };
};

/**
 * A refused login, shaped like an API error so the toast shows its message
 * (generateApiMessage reads `response.data`).
 */
export class LoginError extends Error {
  readonly response: { status: number; data: unknown };

  constructor(status: number, data: unknown) {
    const message = (data as { message?: unknown } | null)?.message;
    super(typeof message === "string" && message ? message : "The login did not work");
    this.name = SESSION_ROUTE_ERROR;
    this.response = { status, data };
  }
}

/**
 * Logs in through the Next server (POST /api/session with the email and the
 * password as typed): it asks the auth API, sets the session cookies and
 * answers the account's email, username and claims. Rejects with a
 * LoginError carrying the server's status and message.
 */
export const login = async (credentials: { email: string; password: string }): Promise<LoginAnswer> => {
  const response = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: credentials.email, password: credentials.password }),
  });
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  if (!response.ok) throw new LoginError(response.status, body);
  const { userData, claims } = (body ?? {}) as Partial<LoginAnswer>;
  if (!userData) throw new LoginError(502, { message: "The session could not be started. Please try again." });
  return { userData, claims: claims ?? null };
};

/**
 * Asks /api/session to renew the session from its refresh cookie: the
 * account as it is now (a new role or practice), its claims and new cookies.
 */
export const updateSession = async (): Promise<UpdateSessionResult> => {
  try {
    const response = await fetch("/api/session", {
      method: "PUT",
      headers: csrfJsonHeaders(),
    });
    const body = (await response.json()) as UpdateSessionResult | null;
    if (body && Object.values(SESSION_STATUS).includes(body.sessionStatus)) return body;
  } catch (error) {
    console.error("Failed to update session:", error);
  }
  return { sessionStatus: SESSION_STATUS.SESSION_UNAVAILABLE, userData: null };
};

/**
 * Ends the session at the auth API (through /api/session, which holds the
 * refresh token) and clears the cookies; the readable status hint is
 * cleared here too in case the route could not be reached.
 */
export const deleteSession = async () => {
  try {
    await fetch("/api/session", {
      method: "DELETE",
      headers: csrfJsonHeaders(),
    });
  } catch (error) {
    console.error("Failed to delete session via API:", error);
  }

  document.cookie = `${AUTH_STATUS_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure; SameSite=Lax`;
};
