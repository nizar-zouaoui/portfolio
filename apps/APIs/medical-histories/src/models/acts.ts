import {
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
      unique: true,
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
  },
  { timestamps: true }
);

const findPaginatedActs: ActsTypeStaticMethods["findPaginated"] =
  async function (this: ActModel, query: PaginationQuery) {
    const validQuery: ValidPaginationQuery = {
      ...query,
      page: query.page ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_PAGE,
      limit: query.limit ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_LIMIT,
    };

    const [paginatedResult] = await this.aggregate<
      PaginatedResult<LeanActDocument>
    >(getPaginationPipeline(validQuery));

    return paginatedResult ?? emptyPage(validQuery.page);
  };
actsSchema.static("findPaginated", findPaginatedActs);

const Acts = model<LeanActDocument, ActModel>("Acts", actsSchema);

export default Acts;
