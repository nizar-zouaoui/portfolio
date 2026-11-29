/**
 * MongoDB aggregation stages shared by every paginated list. Plain objects,
 * so this package does not depend on mongoose; the APIs cast them to
 * `PipelineStage`.
 */

import { SortDirection } from "./PaginationTypes";

export const sortStage = (
  sortField: string,
  sortDirection: SortDirection | undefined
) => {
  const direction = sortDirection === SortDirection.asc ? 1 : -1;
  // _id breaks ties, so pages never overlap or skip items with equal values.
  return { $sort: { [sortField]: direction, _id: direction } };
};

/**
 * Splits the matched documents into one page plus the counts. An empty match
 * gives `items: []`, `totalCount: 0` and `totalPages: 0`.
 */
export const paginationStages = (page: number, limit: number) => {
  const count = { $ifNull: [{ $arrayElemAt: ["$totalCount.count", 0] }, 0] };
  return [
    {
      $facet: {
        items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        totalCount: [{ $count: "count" }],
      },
    },
    {
      $project: {
        items: 1,
        totalCount: count,
        totalPages: { $ceil: { $divide: [count, limit] } },
        currentPage: { $literal: page },
        hasNextPage: { $gt: [count, page * limit] },
        hasPreviousPage: { $literal: page > 1 },
      },
    },
  ];
};

/** What an empty page looks like (used when an aggregation yields nothing). */
export const emptyPage = (page: number) => ({
  items: [],
  totalCount: 0,
  totalPages: 0,
  currentPage: page,
  hasNextPage: false,
  hasPreviousPage: page > 1,
});
