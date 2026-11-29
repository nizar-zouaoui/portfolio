import { FlattenMaps, HydratedDocument } from "mongoose";

import { AuthMethods } from "../enums/auth-methods";

export interface IAuth {
  email: string;
  /**
   * What the client sends (today the SHA-256 hex digest of the password typed
   * in the browser). The API never stores it as is: the database holds a
   * salted scrypt hash of it, and no response ever contains this field.
   */
  password: string;
  authMethod: AuthMethods;
}
export interface IAuthDocument extends IAuth {
  userId: string;
}
export type HydratedAuthDocument = HydratedDocument<IAuthDocument>;
export type LeanAuthDocument = FlattenMaps<IAuthDocument> & {
  _id: string;
};
/** An auth as the API returns it: never with the password hash. */
export type PublicAuthDocument = Omit<LeanAuthDocument, "password">;
