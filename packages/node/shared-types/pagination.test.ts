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

/** The $facet stage (the first) and the $project stage (the second) of a page. */
const facetOf = (stages: ReturnType<typeof paginationStages>) => {
  const facet = stages[0].$facet;
  if (facet === undefined) throw new Error("The first stage is not a $facet");
  return facet;
};
const projectOf = (stages: ReturnType<typeof paginationStages>) => {
  const project = stages[1].$project;
  if (project === undefined) throw new Error("The second stage is not a $project");
  return project;
};

describe("paginationStages", () => {
  it("skips the earlier pages and limits the page size", () => {
    const facet = facetOf(paginationStages(3, 20));

    expect(facet.items).toEqual([{ $skip: 40 }, { $limit: 20 }]);
  });

  it("defaults the count to 0 so an empty match has zeros, not nulls", () => {
    const project = projectOf(paginationStages(1, 10));

    expect(project.totalCount).toEqual({
      $ifNull: [{ $arrayElemAt: ["$totalCount.count", 0] }, 0],
    });
    expect(project.hasPreviousPage).toEqual({ $literal: false });
  });

  it("marks a later page as having a previous page", () => {
    const project = projectOf(paginationStages(2, 10));

    expect(project.hasPreviousPage).toEqual({ $literal: true });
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
