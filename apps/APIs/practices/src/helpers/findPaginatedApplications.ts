import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";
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
export const APPLICATION_SEARCH_FIELDS = [
  "practiceName",
  "applicantEmail",
  "address.city",
  "licenceNumber",
];

/** Filter by status (optional) and keyword, sort, then one page plus counts. */
const getApplicationsPipeline = (
  query: ValidPaginationQuery & { status?: DOCTOR_APPLICATION_STATUS }
): PipelineStage[] => {
  const { page, limit, keyword, status } = query;
  const pattern = keyword && escapeRegex(keyword);

  return [
    {
      $match: {
        ...(status && { status }),
        ...(pattern && {
          $or: APPLICATION_SEARCH_FIELDS.map((field) => ({
            [field]: { $regex: pattern, $options: "i" },
          })),
        }),
      },
    },
    sortStage(query["sort-field"] ?? "createdAt", query["sort-direction"]),
    ...paginationStages(page, limit),
  ] as PipelineStage[];
};

export default getApplicationsPipeline;
