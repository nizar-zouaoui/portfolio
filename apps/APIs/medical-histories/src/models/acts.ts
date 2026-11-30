import {
  ACT_DURATION_LIMITS,
  ActModel,
  ActsTypeStaticMethods,
  LeanActDocument,
} from "@nizar-repo/medical-histories-types";
import { emptyPage } from "@nizar-repo/shared-types/pagination";
import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";
import {
  DEFAULT_PAGINATION_LIMITS,
  ValidPaginationQuery,
} from "@nizar-repo/shared-types/validation";
import { model, Schema } from "mongoose";

import getPaginationPipeline from "helpers/findPaginatedActs";

const actsSchema = new Schema<LeanActDocument, ActModel>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      required: false,
      trim: true,
    },
    // How long the act takes; an online booking needs this much free time.
    durationMinutes: {
      type: Number,
      required: true,
      min: ACT_DURATION_LIMITS.MIN,
      max: ACT_DURATION_LIMITS.MAX,
      default: ACT_DURATION_LIMITS.DEFAULT,
    },
    // Whether patients may book the act online (public booking routes).
    bookableOnline: { type: Boolean, required: true, default: false },
    // The owning practice, from the caller's token; never from a request.
    practiceId: { type: String, required: true },
  },
  { timestamps: true }
);

/**
 * An act name is unique within a practice (two practices may both have
 * "Scaling"). Replaces ACT_NAME_INDEX_BEFORE_PRACTICES, the unique index on
 * `name` alone, which the start-up migration drops (helpers/migratePractice.ts).
 */
export const ACT_NAME_INDEX = { practiceId: 1, name: 1 } as const;
export const ACT_NAME_INDEX_BEFORE_PRACTICES = { name: 1 } as const;

actsSchema.index(ACT_NAME_INDEX, { unique: true });

const findPaginatedActs: ActsTypeStaticMethods["findPaginated"] =
  async function (this: ActModel, practiceId: string, query: PaginationQuery) {
    const validQuery: ValidPaginationQuery = {
      ...query,
      page: query.page ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_PAGE,
      limit: query.limit ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_LIMIT,
    };

    const [paginatedResult] = await this.aggregate<
      PaginatedResult<LeanActDocument>
    >(getPaginationPipeline(practiceId, validQuery));

    return paginatedResult ?? emptyPage(validQuery.page);
  };
actsSchema.static("findPaginated", findPaginatedActs);

const Acts = model<LeanActDocument, ActModel>("Acts", actsSchema);

export default Acts;
