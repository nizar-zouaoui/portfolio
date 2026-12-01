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
  /**
   * When the account proved it reads mail at `email` (a confirmation link
   * was used). Absent: not confirmed (accounts from before email
   * confirmation stay unconfirmed until they confirm, A31). Cleared when an
   * administrator changes the address.
   */
  emailConfirmedAt?: Date;
  /**
   * A new address the account asked for (PATCH /users/me with the current
   * password) and has not confirmed yet. The login address stays `email`
   * until the link sent to this one is used (A35).
   */
  pendingEmail?: string;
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
  /** Whether `email` is confirmed (the notifications API's address rules). */
  emailConfirmed: boolean;
  /** A new address waiting for its confirmation, when there is one. */
  pendingEmail?: string;
};

/**
 * GET /users/:id/email-confirmation (the medical-histories API's service
 * route): whether the account's address is confirmed now, nothing else.
 */
export type UserEmailConfirmation = {
  emailConfirmed: boolean;
};

export type FullUserType =Omit<LeanUserDocument, "auths" | "roleId"> & {
  role: LeanRoleDocument;
  auths: PublicAuthDocument[];
};
