import { describe, expect, it } from "vitest";

import { emptyPage, paginationStages, sortStage } from "./pagination";
import { SortDirection } from "./PaginationTypes";

describe("sortStage", () => {
  it("sorts descending by default and breaks ties on _id", () => {
    expect(sortStage("createdAt", undefined)).toEqual({
      $sort: { createdAt: -1, _id: -1 },
    });
  });

  it("sorts ascending when asked", () => {
    expect(sortStage("name", SortDirection.asc)).toEqual({
      $sort: { name: 1, _id: 1 },
    });
  });
});

describe("paginationStages", () => {
  it("skips the earlier pages and limits the page size", () => {
    const [facet] = paginationStages(3, 20) as unknown as [
      { $facet: { items: unknown[] } },
    ];

    expect(facet.$facet.items).toEqual([{ $skip: 40 }, { $limit: 20 }]);
  });

  it("defaults the count to 0 so an empty match has zeros, not nulls", () => {
    const [, project] = paginationStages(1, 10) as unknown as [
      unknown,
      { $project: Record<string, unknown> },
    ];

    expect(project.$project.totalCount).toEqual({
      $ifNull: [{ $arrayElemAt: ["$totalCount.count", 0] }, 0],
    });
    expect(project.$project.hasPreviousPage).toEqual({ $literal: false });
  });

  it("marks a later page as having a previous page", () => {
    const [, project] = paginationStages(2, 10) as unknown as [
      unknown,
      { $project: Record<string, unknown> },
    ];

    expect(project.$project.hasPreviousPage).toEqual({ $literal: true });
  });
});

describe("emptyPage", () => {
  it("is a page with no items and zero counts", () => {
    expect(emptyPage(1)).toEqual({
      items: [],
      totalCount: 0,
      totalPages: 0,
      currentPage: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });
});
