import { FlattenMaps, HydratedDocument } from "mongoose";

import { PublicAuthDocument } from "./auth";
import { LeanRoleDocument } from "./roles";

export interface IUser {
  username: string;
  email: string;
}
export interface IUserDocument extends IUser {
  auths: string[];
  roleId: string;
  /**
   * The practice the account belongs to (a 24-hex id of the practices API),
   * if any. Only an administrator sets or clears it (PATCH /users/:id); it is
   * copied into every access token.
   */
  practiceId?: string;
}
export type HydratedUserDocument = HydratedDocument<IUserDocument>;
export type LeanUserDocument = FlattenMaps<IUserDocument> & {
  _id: string;
};

export type FullUserType = Omit<LeanUserDocument, "auths" | "roleId"> & {
  role: LeanRoleDocument;
  auths: PublicAuthDocument[];
};
