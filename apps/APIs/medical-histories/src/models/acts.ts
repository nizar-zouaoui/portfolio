import {
  ACT_DURATION_LIMITS,
  ActListFilter,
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
    // Archived instead of deleted (build step 6b): never from a request body;
    // only DELETE /acts/:id and POST /acts/:id/restore change it.
    archived: { type: Boolean, required: true, default: false },
    archivedAt: { type: Date, required: false },
  },
  { timestamps: true }
);

/**
 * An act name is unique among the practice's acts that are NOT archived (two
 * practices may both have "Scaling", and an archived "Scaling" does not stop
 * a new one). The partial filter matches only documents whose `archived` is
 * false, so every act must carry the flag: the start-up migration
 * (helpers/migrateActArchive.ts) gives it to older acts first, then creates
 * this index and drops the older unique index on the same key without a
 * filter (ACT_NAME_INDEX of build step 2b, which itself replaced
 * ACT_NAME_INDEX_BEFORE_PRACTICES, the unique index on `name` alone).
 */
export const ACT_NAME_INDEX = { practiceId: 1, name: 1 } as const;
export const ACT_NAME_INDEX_BEFORE_PRACTICES = { name: 1 } as const;
export const ACT_NAME_INDEX_OPTIONS = {
  name: "act_name_active_unique",
  unique: true,
  partialFilterExpression: { archived: false },
};

actsSchema.index(ACT_NAME_INDEX, ACT_NAME_INDEX_OPTIONS);

const findPaginatedActs: ActsTypeStaticMethods["findPaginated"] =
  async function (
    this: ActModel,
    practiceId: string,
    query: PaginationQuery,
    filter: ActListFilter = {}
  ) {
    const validQuery: ValidPaginationQuery = {
      ...query,
      page: query.page ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_PAGE,
      limit: query.limit ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_LIMIT,
    };

    const [paginatedResult] = await this.aggregate<
      PaginatedResult<LeanActDocument>
    >(getPaginationPipeline(practiceId, validQuery, filter));

    return paginatedResult ?? emptyPage(validQuery.page);
  };
actsSchema.static("findPaginated", findPaginatedActs);

const Acts = model<LeanActDocument, ActModel>("Acts", actsSchema);

export default Acts;
