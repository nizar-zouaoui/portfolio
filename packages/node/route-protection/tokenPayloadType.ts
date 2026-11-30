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
};

export interface IAccessResource {
  accessPrivilege: ACCESS_PRIVILEGE;

  resource: RESOURCE;
}

export interface IRole {
  name: string;
  accessResources: IAccessResource[];
}
