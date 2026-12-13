import { useEffect, useState } from "react";

import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";
import {
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Api from "sdks";

import getInitalQueryParams from "helpers/getInitialQueryParams";
import useOwnSearchParams from "helpers/useOwnSearchParams";

/** The status filter's value: one status, or every application. */
export type StatusFilter = DOCTOR_APPLICATION_STATUS | "ALL";

const STATUS_FILTERS: StatusFilter[] = [
  ...Object.values(DOCTOR_APPLICATION_STATUS),
  "ALL",
];

/** The filter in the address, pending when absent or unknown. */
export const statusFromSearch = (value: string | null): StatusFilter =>
  STATUS_FILTERS.includes(value as StatusFilter)
    ? (value as StatusFilter)
    : DOCTOR_APPLICATION_STATUS.PENDING;

export const APPLICATIONS_QUERY_KEY = ["doctor-applications"] as const;

const useApplicationsList = () => {
  const [searchParams, setSearchParams] = useOwnSearchParams();
  const [query, setQuery] = useState<PaginationQuery>(
    getInitalQueryParams(searchParams),
  );
  const [status, setStatusState] = useState<StatusFilter>(
    statusFromSearch(searchParams.get("status")),
  );

  useEffect(() => {
    setSearchParams(
      {
        page: (query.page || 1).toString(),
        limit: (query.limit || 10).toString(),
        keyword: query.keyword || "",
        ["sort-direction"]: query["sort-direction"] || SortDirection.desc,
        ["sort-field"]: query["sort-field"] || "createdAt",
        status,
      },
      { replace: true },
    );
  }, [query, status, setSearchParams]);

  const {
    data,
    isPending: isLoading,
    isError: loadFailed,
    refetch,
  } = useQuery({
    queryKey: [...APPLICATIONS_QUERY_KEY, "list", query, status],
    queryFn: () =>
      Api.practicesSDK.getApplicationsPaginated({
        query: { ...query, ...(status !== "ALL" && { status }) },
      }),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  /** A new filter starts again at the first page. */
  const setStatus = (next: StatusFilter) => {
    setStatusState(next);
    setQuery((current) => ({ ...current, page: 1 }));
  };

  return {
    data,
    isLoading,
    loadFailed,
    /** Asks again after a failed load ("Try again"). */
    retry: () => void refetch(),
    query,
    setQuery,
    status,
    setStatus,
  };
};

export default useApplicationsList;
