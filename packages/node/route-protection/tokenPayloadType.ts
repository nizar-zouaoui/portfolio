import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";

export type TokenPayloadType = {
  userId: string;
  email: string;
  role: IRole;
  /**
   * The practice of the account when the token was issued (a 24-hex id).
   * Absent for an account in no practice and for service tokens. APIs take
   * the caller's practice from here only, never from the request.
   */
  practiceId?: string;
  /**
   * The id of the server-side session (auth API) the token was issued for.
   * Every token issued at login, sign-up or refresh carries it; service
   * tokens do not. The APIs do not look the session up: a revoked session's
   * access token stays valid until it expires (15 minutes by default).
   */
  sid?: string;
  /**
   * Whether the account's email address was confirmed when the token was
   * issued: the auth API reads it from the database at every login, sign-up
   * and refresh. Absent from service tokens and from tokens issued before
   * email confirmation existed; only `true` counts as confirmed
   * (`requireConfirmedEmail`).
   */
  emailConfirmed?: boolean;
};

export interface IAccessResource {
  accessPrivilege: ACCESS_PRIVILEGE;

  resource: RESOURCE;
}

export interface IRole {
  name: string;
  accessResources: IAccessResource[];
}
