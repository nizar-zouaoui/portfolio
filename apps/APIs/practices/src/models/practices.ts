import {
  LeanPracticeDocument,
  PRACTICE_STATUS,
  PracticeModel,
  PracticesTypeStaticMethods,
} from "@nizar-repo/practices-types";
import { emptyPage } from "@nizar-repo/shared-types/pagination";
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";
import {
  DEFAULT_PAGINATION_LIMITS,
  ValidPaginationQuery,
} from "@nizar-repo/shared-types/validation";
import { model, Schema } from "mongoose";

import getPaginationPipeline from "helpers/findPaginated";
import { SLUG_PATTERN } from "helpers/slug";

const addressSchema = new Schema(
  {
    street: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    city: { type: String, trim: true },
    country: { type: String, trim: true },
  },
  { _id: false }
);

const practicesSchema = new Schema<LeanPracticeDocument, PracticeModel>(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      match: SLUG_PATTERN,
    },
    address: { type: addressSchema, required: false },
    phoneNumber: { type: String, trim: true },
    status: {
      type: String,
      enum: Object.values(PRACTICE_STATUS),
      default: PRACTICE_STATUS.ACTIVE,
      required: true,
    },
    // Set by PATCH /practices/:id/status; see services/practices.
    statusChangedAt: { type: Date, required: false },
    onlineBookingSynced: { type: Boolean, required: false },
  },
  { timestamps: true }
);

practicesSchema.index({ slug: 1 }, { unique: true });

const findPaginatedPractices: PracticesTypeStaticMethods["findPaginated"] =
  async function (this: PracticeModel, query) {
    const validQuery: ValidPaginationQuery = {
      ...query,
      page: query.page ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_PAGE,
      limit: query.limit ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_LIMIT,
    };

    const [paginatedResult] = await this.aggregate<
      PaginatedResult<LeanPracticeDocument>
    >(getPaginationPipeline(validQuery));

    return paginatedResult ?? emptyPage(validQuery.page);
  };
practicesSchema.static("findPaginated", findPaginatedPractices);

const Practices = model<LeanPracticeDocument, PracticeModel>(
  "Practices",
  practicesSchema,
  "practices"
);

export default Practices;
