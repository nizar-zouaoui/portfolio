import { ActListFilter } from "@nizar-repo/medical-histories-types";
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
 * The acts a list or a selection may offer: not archived. `$ne: true` also
 * keeps an act stored before the archive flag existed (the start-up
 * migration gives every act the flag, but a query never depends on it).
 */
export const ACTIVE_ACT = { archived: { $ne: true } } as const;

/**
 * One page of the acts of `practiceId`: the practice is matched first, so the
 * search, the sort, the page and the counts never see another practice's acts.
 * Active acts by default; the archived ones only when `filter.archived`.
 */
const getActsPaginationPipeline = (
  practiceId: string,
  query: ValidPaginationQuery,
  filter: ActListFilter = {}
): PipelineStage[] => {
  const { page, limit, keyword } = query;
  const pattern = keyword && escapeRegex(keyword);

  return [
    {
      $match: {
        practiceId,
        ...(filter.archived ? { archived: true } : ACTIVE_ACT),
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
