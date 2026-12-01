import { FlattenMaps, HydratedDocument } from "mongoose";

import { PublicAuthDocument } from "./auth";
import { LeanRoleDocument } from "./roles";

export interface IUser {
  username: string;
  email: string;
}

/**
 * The account's own patient profile (build step 5b), all optional: set by the
 * account through PATCH /users/me, answered by GET /users/me and by the admin
 * user routes, never copied into a token.
 */
export interface IUserProfile {
  /** Trimmed, 2 to 100 characters. */
  fullName?: string;
  /** A real date "YYYY-MM-DD" from 1900-01-01, before today. */
  birthDate?: string;
  /** The practices' loose format: digits, spaces and + ( ) - . (3 to 30). */
  phoneNumber?: string;
}

/** The profile fields, in a fixed order. */
export const USER_PROFILE_FIELDS = ["fullName", "birthDate", "phoneNumber"] as const;

/** PATCH /users/me: a value sets the field, null or "" clears it, absent leaves it. */
export type UserProfileUpdate = {
  [K in keyof IUserProfile]?: string | null;
};

export interface IUserDocument extends IUser, IUserProfile {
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

/**
 * GET /users/:id/contact (the notifications API's service route): the
 * account's address and the names an email greets it with, nothing else.
 * `fullName` is absent when the account has not set it.
 */
export type UserContact = {
  email: string;
  username: string;
  fullName?: string;
};

export type FullUserType =Omit<LeanUserDocument, "auths" | "roleId"> & {
  role: LeanRoleDocument;
  auths: PublicAuthDocument[];
};
