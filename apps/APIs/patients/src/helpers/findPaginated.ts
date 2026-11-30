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
 * The patients a list or a suggestion may offer: not archived. `$ne: true`
 * also keeps a patient stored before the archive flag existed.
 */
export const ACTIVE_PATIENT = { archived: { $ne: true } } as const;

/** The archive part of a list's filter (see PatientListFilter). */
const archiveMatch = (filter: PatientListFilter) => {
  if (filter.archived === true) return { archived: true };
  if (filter.archived === false) return ACTIVE_PATIENT;
  // A lookup by medical history finds archived patients too.
  return filter.medicalHistoryIds ? {} : ACTIVE_PATIENT;
};

/**
 * One page of the patients of `practiceId`: the practice is matched first,
 * so the search, the sort, the page and the counts never see another
 * practice's patients. Active patients unless the filter says otherwise.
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
        ...archiveMatch(filter),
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
