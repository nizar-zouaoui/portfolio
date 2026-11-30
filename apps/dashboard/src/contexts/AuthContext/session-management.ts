/**
 * The dashboard's side of the session. The session is the Next client's
 * (both apps share one origin behind the gateway): its /api/session route
 * keeps the tokens in cookies, the refresh token in an httpOnly one that no
 * script, this one included, can read. The dashboard only ever reads the
 * readable API_TOKEN cookie (the access token, sent as a Bearer header) and
 * asks /api/session to renew, never the auth API itself.
 */
import type { NewSessionTokens } from "@nizar-repo/auth-types";

export enum SESSION_STATUS {
  SESSION_UPDATED = "SESSION_UPDATED",
  SESSION_DELETED = "SESSION_DELETED",
  /** The auth API could not be asked: the session was not renewed, nor ended. */
  SESSION_UNAVAILABLE = "SESSION_UNAVAILABLE",
}

export type UpdateSessionResult =
  | {
      sessionStatus: SESSION_STATUS.SESSION_UPDATED;
      userData: {
        email: string;
        username: string;
      };
    }
  | {
      sessionStatus: SESSION_STATUS.SESSION_DELETED | SESSION_STATUS.SESSION_UNAVAILABLE;
      userData: null;
    };

/** A readable cookie by name, or null. */
export function getCookie(name: string) {
  const nameEQ = name + "=";
  const cookies = document.cookie.split(";");

  for (let i = 0; i < cookies.length; i++) {
    const c = cookies[i].trim();
    if (c.indexOf(nameEQ) === 0) {
      return c.substring(nameEQ.length);
    }
  }
  return null;
}

function deleteCookie(name: string) {
  document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure; SameSite=Lax`;
}

const JSON_HEADERS = { "Content-Type": "application/json" };

/**
 * Hands the tokens of a login to /api/session, which sets the session
 * cookies. Resolves to whether the session exists now. The refresh token
 * is not kept anywhere on this side.
 */
export const createSession = async (tokens: NewSessionTokens): Promise<boolean> => {
  try {
    const response = await fetch("/api/session", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({
        token: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        accessTokenExpiresAt: tokens.accessTokenExpiresAt,
        refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
      }),
    });
    return response.ok;
  } catch (error) {
    console.error("Failed to create session:", error);
    return false;
  }
};

/**
 * Asks /api/session to renew the session from its refresh cookie: the
 * account as it is now (a new role or practice) and a new API_TOKEN cookie.
 */
export const updateSession = async (): Promise<UpdateSessionResult> => {
  try {
    const response = await fetch("/api/session", {
      method: "PUT",
      headers: JSON_HEADERS,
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
 * refresh token) and clears the cookies; the readable ones are cleared here
 * too in case the route could not be reached.
 */
export const deleteSession = async () => {
  try {
    await fetch("/api/session", {
      method: "DELETE",
      headers: JSON_HEADERS,
    });
  } catch (error) {
    console.error("Failed to delete session via API:", error);
  }

  deleteCookie("API_TOKEN");
  deleteCookie("AUTH_STATUS");
};
