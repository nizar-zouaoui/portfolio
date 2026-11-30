import { PatientListFilter } from "@nizar-repo/patients-types";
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

/**
 * One page of the patients of `practiceId`: the practice is matched first,
 * so the search, the sort, the page and the counts never see another
 * practice's patients.
 */
const getPaginationPipeline = (
  practiceId: string,
  query: ValidPaginationQuery,
  filter: PatientListFilter = {}
): PipelineStage[] => {
  const { page, limit, keyword } = query;
  const pattern = keyword && escapeRegex(keyword);

  return [
    {
      $match: {
        practiceId,
        ...(filter.medicalHistoryIds && {
          medicalHistoryId: { $in: filter.medicalHistoryIds },
        }),
        ...(pattern && {
          $or: PATIENT_SEARCH_FIELDS.map((field) => ({
            [field]: { $regex: pattern, $options: "i" },
          })),
        }),
      },
    },
    sortStage(query["sort-field"] ?? "createdAt", query["sort-direction"]),
    ...paginationStages(page, limit),
  ] as PipelineStage[];
};

export default getPaginationPipeline;
