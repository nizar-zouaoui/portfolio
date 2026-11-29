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
export const PATIENT_SEARCH_FIELDS = ["fullName", "phoneNumber", "email"];

const getPaginationPipeline = (
  query: ValidPaginationQuery
): PipelineStage[] => {
  const { page, limit, keyword } = query;
  const pattern = keyword && escapeRegex(keyword);

  return [
    {
      $match: pattern
        ? {
            $or: PATIENT_SEARCH_FIELDS.map((field) => ({
              [field]: { $regex: pattern, $options: "i" },
            })),
          }
        : {},
    },
    sortStage(query["sort-field"] ?? "createdAt", query["sort-direction"]),
    ...paginationStages(page, limit),
  ] as PipelineStage[];
};

export default getPaginationPipeline;
