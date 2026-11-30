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
   * How long the act takes, in whole minutes (ACT_DURATION_LIMITS: 5 to 480,
   * default 30). An online booking of the act needs this much free time.
   */
  durationMinutes?: number;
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
}
export type HydratedActDocument = HydratedDocument<IActDocument>;
export type LeanActDocument = FlattenMaps<IActDocument> & {
  _id: Types.ObjectId;
};

export type ActModel = Model<LeanActDocument> & ActsTypeStaticMethods;

export type ActsTypeStaticMethods = {
  findPaginated: (
    this: ActModel,
    practiceId: string,
    args: PaginationQuery
  ) => Promise<PaginatedResult<LeanActDocument>>;
};
