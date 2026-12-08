import { Jsonified } from "@nizar-repo/shared-types/json";
import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";
import { FlattenMaps, HydratedDocument, Model, Types } from "mongoose";
export interface IAct {
  name: string;
  price: number;
  description: string;
  /**
   * How long an appointment for the act lasts, in whole minutes, a multiple
   * of 5 (ACT_DURATION_LIMITS: 5 to 480), and the step between the start
   * times patients are offered for it. Required when an act is created; an
   * act stored before durations existed reads as 30.
   */
  durationMinutes: number;
  /** Whether patients may book the act online (default false). */
  bookableOnline?: boolean;
}

export interface IActDocument extends IAct {
  durationMinutes: number;
  bookableOnline: boolean;
  /**
   * The practice that owns the act (a 24-hex id). Set by the API from the
   * caller's token on create; never read from a request and never changed.
   */
  practiceId: string;
  /**
   * An archived act (DELETE /acts/:id archives, POST /acts/:id/restore
   * restores; build step 6b) is left out of the default list, the
   * appointment form's choices and the public booking routes, and cannot be
   * put on a new appointment; everything that already refers to it keeps it.
   * Names are unique among the practice's acts that are not archived.
   */
  archived?: boolean;
  /** When it was archived (absent while it is not). */
  archivedAt?: Date;
}
export type HydratedActDocument = HydratedDocument<IActDocument>;
export type LeanActDocument = FlattenMaps<IActDocument> & {
  _id: Types.ObjectId;
};

/** An act as the API's callers read it (JSON): the id and `archivedAt` are strings. */
export type ActJson = Jsonified<LeanActDocument>;

export type ActModel = Model<LeanActDocument> & ActsTypeStaticMethods;

export type ActsTypeStaticMethods = {
  findPaginated: (
    this: ActModel,
    practiceId: string,
    args: PaginationQuery,
    filter?: ActListFilter
  ) => Promise<PaginatedResult<LeanActDocument>>;
};

/** Which acts a list shows: the active ones (default) or the archived ones. */
export type ActListFilter = { archived?: boolean };
