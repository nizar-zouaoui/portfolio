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
    }
  | {
      sessionStatus:
        | SESSION_STATUS.SESSION_DELETED
        | SESSION_STATUS.SESSION_UNAVAILABLE;
      userData: null;
    }
  | null;
