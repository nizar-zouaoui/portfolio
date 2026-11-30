import {
  paginationStages,
  sortStage,
} from "@nizar-repo/shared-types/pagination";
import {
  escapeRegex,
  ValidPaginationQuery,
} from "@nizar-repo/shared-types/validation";
import { PipelineStage } from "mongoose";

/** The text fields `keyword` is searched in (case-insensitive substring). */
export const ACT_SEARCH_FIELDS = ["name", "description"];

/**
 * One page of the acts of `practiceId`: the practice is matched first, so the
 * search, the sort, the page and the counts never see another practice's acts.
 */
const getActsPaginationPipeline = (
  practiceId: string,
  query: ValidPaginationQuery
): PipelineStage[] => {
  const { page, limit, keyword } = query;
  const pattern = keyword && escapeRegex(keyword);

  return [
    {
      $match: {
        practiceId,
        ...(pattern && {
          $or: ACT_SEARCH_FIELDS.map((field) => ({
            [field]: { $regex: pattern, $options: "i" },
          })),
        }),
      },
    },
    sortStage(query["sort-field"] ?? "createdAt", query["sort-direction"]),
    ...paginationStages(page, limit),
  ] as PipelineStage[];
};

export default getActsPaginationPipeline;
