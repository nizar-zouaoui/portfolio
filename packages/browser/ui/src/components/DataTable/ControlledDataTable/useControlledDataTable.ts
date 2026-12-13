"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";

import { DataTableColumn } from "../DataTableColumnInterface";
import {
  safeGetValueByPath,
  safeRenderContent,
} from "../../../utils/safeDataAccess";

export const SEARCH_DEBOUNCE_MS = 300;

/**
 * Next sort of a column click: the same column flips its direction, another
 * column starts ascending. Sorting or searching goes back to the first page.
 */
export const nextSortQuery = (
  prev: PaginationQuery,
  field: string
): PaginationQuery => ({
  ...prev,
  page: 1,
  "sort-field": field,
  "sort-direction":
    prev["sort-field"] === field && prev["sort-direction"] === SortDirection.asc
      ? SortDirection.desc
      : SortDirection.asc,
});

const useControlledDataTable = <T>(
  setQuery: React.Dispatch<React.SetStateAction<PaginationQuery>>
) => {
  const [searchTerm, setSearchTerm] = useState("");
  // The keyword last sent to the query: nothing is sent while the input is
  // unchanged (in particular not on mount).
  const sentKeyword = useRef("");

  useEffect(() => {
    if (searchTerm === sentKeyword.current) return;

    const timeoutId = setTimeout(() => {
      sentKeyword.current = searchTerm;
      setQuery((prev) => ({ ...prev, page: 1, keyword: searchTerm }));
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timeoutId);
  }, [searchTerm, setQuery]);

  const handlePageChange = useCallback(
    (newPage: number) => setQuery((prev) => ({ ...prev, page: newPage })),
    [setQuery]
  );

  const handleSortChange = useCallback(
    (field: string) => setQuery((prev) => nextSortQuery(prev, field)),
    [setQuery]
  );

  const renderCell = useCallback((item: T, column: DataTableColumn<T>) => {
    if (column.cell) return column.cell(item);
    const value = column.selector
      ? safeGetValueByPath(item, column.selector)
      : "";
    return safeRenderContent(value);
  }, []);

  return {
    handlePageChange,
    handleSortChange,
    renderCell,
    searchTerm,
    setSearchTerm,
  };
};

export default useControlledDataTable;
