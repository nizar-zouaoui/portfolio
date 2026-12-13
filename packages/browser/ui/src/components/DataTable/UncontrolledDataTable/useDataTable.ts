"use client";

import { useState } from "react";

import {
  PaginatedResult,
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import useControlledDataTable from "../ControlledDataTable/useControlledDataTable";

const useDataTable = <T>(
  fetchFunction: (query: PaginationQuery) => Promise<PaginatedResult<T>>,
  initialQuery: PaginationQuery = {
    page: 1,
    limit: 10,
    "sort-direction": SortDirection.asc,
    "sort-field": "createdAt",
    keyword: "",
  }
) => {
  const [query, setQuery] = useState(initialQuery);

  // v5: object signature; keepPreviousData became placeholderData, and the
  // v3 "loading" status (no data yet) is now "pending". The query key holds
  // the whole query, so a changed query fetches by itself.
  const { data, isPending: isLoading } = useQuery({
    queryKey: ["dataTableData", query],
    queryFn: () => fetchFunction(query),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  const {
    handlePageChange,
    handleSortChange,
    renderCell,
    searchTerm,
    setSearchTerm,
  } = useControlledDataTable<T>(setQuery);

  return {
    data,
    isLoading,
    handlePageChange,
    handleSortChange,
    renderCell,
    searchTerm,
    setSearchTerm,
    query,
  };
};

export default useDataTable;
