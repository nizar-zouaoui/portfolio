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

/** What a confirmation link confirmed. */
export type EmailConfirmationResult = {
  /**
   * `email-confirmation`: the account's address is confirmed now;
   * `email-change`: the new address replaced the old one and is confirmed.
   */
  purpose: "email-confirmation" | "email-change";
};

export type EmailRouteTypes = {
  /**
   * Uses a one-time link's token (no session needed: the link may be
   * opened in another browser). Every token that confirms nothing (unknown,
   * used, expired, replaced, or issued for an address that is no longer the
   * one it would confirm) is the same 400 INVALID_EMAIL_LINK_MESSAGE.
   * Rate limited per address (429).
   */
  "/auth/email/confirm": {
    POST: {
      body: { token: string };
      response: EmailConfirmationResult;
    };
  };
  /**
   * Sends the signed-in account's link again (needs a session): the
   * confirmation of its address (`purpose` absent or `email-confirmation`),
   * or of its pending new address (`email-change`). The answer is the same
   * 202 whether or not a link was sent (nothing is sent for an address that
   * is already confirmed, or when there is no pending address). Rate
   * limited per account and per address (429).
   */
  "/auth/email/resend": {
    POST: {
      body: { purpose?: "email-confirmation" | "email-change" };
      response: { message: string };
    };
  };
};

export type PasswordRouteTypes = {
  /**
   * Asks for a password reset link for `email` (no session). Always the
   * same 202 FORGOT_PASSWORD_MESSAGE, whether an account uses the address
   * or not, also when that address asked too often (nothing is sent then).
   * 429 with Retry-After only when the caller's own network address asked
   * too often, whatever the address. 422 for a malformed email.
   */
  "/auth/password/forgot": {
    POST: {
      body: { email: string };
      response: { message: string };
    };
  };
  /**
   * Sets a new password with a reset link's token (no session). The
   * password rules are checked first (422 with their own messages; the link
   * stays usable). Every link that resets nothing is the same 400
   * INVALID_RESET_LINK_MESSAGE. Success ends every session of the account;
   * it does not sign in. Rate limited per address (429).
   */
  "/auth/password/reset": {
    POST: {
      body: { token: string; password: string };
      response: { message: string };
    };
  };
};
