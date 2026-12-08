import { Jsonified } from "@nizar-repo/shared-types/json";
import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";
import { FlattenMaps, HydratedDocument, Model, Types } from "mongoose";

import { PRACTICE_STATUS } from "../enums";

/** A practice's postal address; every part is optional. */
export interface IPracticeAddress {
  street?: string;
  postalCode?: string;
  city?: string;
  country?: string;
}

export interface IPractice {
  name: string;
  /**
   * Lower-case, URL-safe and unique. Derived from the name when the practice
   * is created (with a numeric suffix on collision) and never changed by a
   * rename.
   */
  slug: string;
  address?: IPracticeAddress;
  phoneNumber?: string;
  status: PRACTICE_STATUS;
}

export interface IPracticeDocument extends IPractice {
  /** When an administrator last set the status (PATCH /practices/:id/status). */
  statusChangedAt?: Date;
  /**
   * Whether the medical-histories API has applied the last status change to
   * online booking (suspended practice: no public booking). false after a
   * failed call: repeating the same status change repeats the call. Absent
   * on a practice whose status was never changed through the route.
   */
  onlineBookingSynced?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
export type HydratedPracticeDocument = HydratedDocument<IPracticeDocument>;
export type LeanPracticeDocument = FlattenMaps<IPracticeDocument> & {
  _id: Types.ObjectId;
};

/** A practice as the API's callers read it (JSON): the id and the dates are strings. */
export type PracticeJson = Jsonified<LeanPracticeDocument>;

export type PracticeModel = Model<LeanPracticeDocument> &
  PracticesTypeStaticMethods;

export type PracticesTypeStaticMethods = {
  findPaginated: (
    this: PracticeModel,
    args: PaginationQuery
  ) => Promise<PaginatedResult<LeanPracticeDocument>>;
};

/**
 * What a member may change on its own practice (PATCH /practices/mine).
 * An empty string clears `phoneNumber` or an address part.
 */
export type PracticeMineUpdateBody = {
  name?: string;
  address?: IPracticeAddress;
  phoneNumber?: string;
};

/** PATCH /practices/:id/status (administrators). */
export type PracticeStatusBody = {
  status: PRACTICE_STATUS;
};
