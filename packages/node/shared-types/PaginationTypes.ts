export type PaginationQuery = {
  limit?: number;
  page?: number;
  "sort-direction"?: SortDirection;
  "sort-field"?: string;
  keyword?: string;
};

export type PaginatedResult<T> = {
  items: T[];
  /** Number of items matching the query over all pages (0 when none). */
  totalCount: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  /** 0 when nothing matches. */
  totalPages: number;
  currentPage: number;
};

export enum SortDirection {
  asc = "asc",
  desc = "desc",
}
