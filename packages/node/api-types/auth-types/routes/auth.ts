import { IAuth } from "../models/auth";

/**
 * What login, sign-up and refresh answer: a short-lived access token (15
 * minutes by default) and the session's refresh token. Times are ISO 8601.
 */
export type SessionTokens = {
  accessToken: string;
  /** When the access token expires (its `exp`). */
  accessTokenExpiresAt: string;
  /**
   * The session's new refresh token. Login and sign-up always answer one;
   * `POST /auth/refresh` leaves it out when it did not rotate the token
   * (a renewal within 30 seconds of the last rotation): the caller keeps the
   * refresh token it has.
   */
  refreshToken?: string;
  /** When the session ends unless it is used again (30 days after its last use by default). */
  refreshTokenExpiresAt: string;
  email: string;
  username: string;
};

/** Login and sign-up always answer a refresh token. */
export type NewSessionTokens = SessionTokens & { refreshToken: string };

export type AuthRouteTypes = {
  "/auth/classic/login/": {
    POST: {
      body: Omit<IAuth, "authMethod">;
      response: NewSessionTokens;
    };
  };
  "/auth/classic/sign-up/": {
    POST: {
      body: Omit<IAuth, "authMethod"> & {
        username: string;
      };
      response: NewSessionTokens;
    };
  };
  "/auth/refresh/": {
    POST: {
      body: { refreshToken: string };
      response: SessionTokens;
    };
  };
  "/auth/logout/": {
    POST: {
      body: { refreshToken: string };
      /** 204, no body. */
      response: void;
    };
  };
  "/auth/logout-all/": {
    POST: {
      /** 204, no body. */
      response: void;
    };
  };
};
