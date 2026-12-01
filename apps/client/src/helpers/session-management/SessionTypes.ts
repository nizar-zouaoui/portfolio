import type { SessionClaims } from "@nizar-repo/auth-types/security/claims";

export enum SESSION_STATUS {
  SESSION_UPDATED = "SESSION_UPDATED",
  SESSION_DELETED = "SESSION_DELETED",
  /**
   * The auth API could not be reached (or refused for a while, 429): the
   * session was not renewed but is not ended either; the cookies stay.
   */
  SESSION_UNAVAILABLE = "SESSION_UNAVAILABLE",
}

export type UpdateSessionReturnType =
  | {
      sessionStatus: SESSION_STATUS.SESSION_UPDATED;
      userData: {
        email: string;
        username: string;
      };
      /** What the page may know about the account (never a token). */
      claims?: SessionClaims | null;
    }
  | {
      sessionStatus:
        | SESSION_STATUS.SESSION_DELETED
        | SESSION_STATUS.SESSION_UNAVAILABLE;
      userData: null;
      claims?: null;
    }
  | null;
