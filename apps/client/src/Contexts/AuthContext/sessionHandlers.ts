import type { NewSessionTokens } from "@nizar-repo/auth-types";

import { UpdateSessionReturnType } from "helpers/session-management/SessionTypes";

/**
 * Hands the tokens of a login or sign-up to /api/session, which keeps them
 * in cookies (the refresh token in an httpOnly one) and answers no token.
 * The page keeps no reference to the refresh token afterwards.
 */
export const createSession = (tokens: NewSessionTokens) =>
  fetch("/api/session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      token: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      accessTokenExpiresAt: tokens.accessTokenExpiresAt,
      refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
    }),
  });

export const updateSession = async (): Promise<UpdateSessionReturnType> => {
  const response = await fetch("/api/session", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
  });
  return response.json() as Promise<UpdateSessionReturnType>;
};

/** Ends this session (at the auth API too) and clears the cookies. */
export const deleteSession = () =>
  fetch("/api/session", {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
    },
  });

/**
 * Ends every session of the account, in every browser, and this one's
 * cookies. Resolves to whether it was done.
 */
export const signOutEverywhere = async (): Promise<boolean> => {
  try {
    const response = await fetch("/api/session/everywhere", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    return response.ok;
  } catch {
    return false;
  }
};
