/**
 * The page's side of the session: it talks only to this app's session
 * routes, which talk to the auth API from the server and keep every token
 * in httpOnly cookies. The page sends credentials and receives what it may
 * know (email, username, claims), never a token. State-changing calls carry
 * the session's CSRF token (helpers/csrf).
 */
import type { SessionClaims } from "@nizar-repo/auth-types/security/claims";

import { withCsrf } from "helpers/csrf";
import { SESSION_ROUTE_ERROR } from "helpers/generateApiMessage";
import { UpdateSessionReturnType } from "helpers/session-management/SessionTypes";

const JSON_HEADERS = { "Content-Type": "application/json" };

/** What a successful login or sign-up answers. */
export type SignInAnswer = {
  success: true;
  userData: { email: string; username: string };
  claims: SessionClaims | null;
};

/**
 * A refused login or sign-up, shaped like an API error so the forms show its
 * message as before (generateApiMessage reads `response.data.message`).
 */
export class SignInError extends Error {
  readonly response: { status: number; data: unknown };

  constructor(status: number, data: unknown) {
    const message = (data as { message?: unknown } | null)?.message;
    super(typeof message === "string" && message ? message : "Signing in did not work");
    this.name = SESSION_ROUTE_ERROR;
    this.response = { status, data };
  }
}

const signIn = async (url: string, body: Record<string, string>): Promise<SignInAnswer> => {
  const response = await fetch(url, {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    data = undefined;
  }
  if (!response.ok) throw new SignInError(response.status, data);
  return data as SignInAnswer;
};

/** Logs in through the Next server: the email and the password as typed. */
export const login = (credentials: { email: string; password: string }) =>
  signIn("/api/session", { email: credentials.email, password: credentials.password });

/** Signs up through the Next server: email, username and the password as typed. */
export const signUp = (account: { email: string; username: string; password: string }) =>
  signIn("/api/session/sign-up", {
    email: account.email,
    username: account.username,
    password: account.password,
  });

export const updateSession = async (): Promise<UpdateSessionReturnType> => {
  const response = await fetch(
    "/api/session",
    withCsrf({ method: "PUT", headers: JSON_HEADERS })
  );
  return response.json() as Promise<UpdateSessionReturnType>;
};

/** Ends this session (at the auth API too) and clears the cookies. */
export const deleteSession = () =>
  fetch("/api/session", withCsrf({ method: "DELETE", headers: JSON_HEADERS }));

/**
 * Ends every session of the account, in every browser, and this one's
 * cookies. Resolves to whether it was done.
 */
export const signOutEverywhere = async (): Promise<boolean> => {
  try {
    const response = await fetch(
      "/api/session/everywhere",
      withCsrf({ method: "POST", headers: JSON_HEADERS })
    );
    return response.ok;
  } catch {
    return false;
  }
};
