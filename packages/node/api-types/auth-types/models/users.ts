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
}
export type HydratedUserDocument = HydratedDocument<IUserDocument>;
export type LeanUserDocument = FlattenMaps<IUserDocument> & {
  _id: string;
};

export type FullUserType = Omit<LeanUserDocument, "auths" | "roleId"> & {
  role: LeanRoleDocument;
  auths: PublicAuthDocument[];
};
