import { useEffect, useState } from "react";

import { PRACTICE_STATUS } from "@nizar-repo/practices-types";
import {
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useConfirm } from "@nizar-repo/ui";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import Api from "sdks";

import generateApiMessage from "helpers/generateApiMessage";
import getInitalQueryParams from "helpers/getInitialQueryParams";
import useOwnSearchParams from "helpers/useOwnSearchParams";

const usePracticesList = () => {
  const queryClient = useQueryClient();
  const { toast } = useToastContext();
  const confirm = useConfirm();
  const [searchParams, setSearchParams] = useOwnSearchParams();
  const [query, setQuery] = useState<PaginationQuery>(
    getInitalQueryParams(searchParams),
  );

  useEffect(() => {
    setSearchParams(
      {
        page: (query.page || 1).toString(),
        limit: (query.limit || 10).toString(),
        keyword: query.keyword || "",
        ["sort-direction"]: query["sort-direction"] || SortDirection.desc,
        ["sort-field"]: query["sort-field"] || "createdAt",
      },
      { replace: true },
    );
  }, [query, setSearchParams]);

  const {
    data,
    isPending: isLoading,
    isError: loadFailed,
    refetch,
  } = useQuery({
    queryKey: ["practices", "list", query],
    queryFn: () => Api.practicesSDK.getPracticesPaginated({ query }),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  const { mutate, isPending: isStatusLoading } = useMutation({
    mutationFn: ({ id, status }: { id: string; status: PRACTICE_STATUS }) =>
      Api.practicesSDK.updatePracticeStatus({
        params: { id },
        body: { status },
      }),
    onSuccess: (_data, { status }) => {
      queryClient.invalidateQueries({ queryKey: ["practices"] });
      toast({
        type: "success",
        message:
          status === PRACTICE_STATUS.SUSPENDED
            ? "Practice suspended"
            : "Practice reactivated",
        timer: 2000,
      });
    },
    onError: (error) => {
      toast({
        type: "error",
        message: generateApiMessage(error),
        timer: 2000,
      });
    },
  });

  /** Suspends an active practice once the user has confirmed; reactivates a suspended one. */
  const toggleStatus = (id: string, name: string, status: PRACTICE_STATUS) => {
    if (status === PRACTICE_STATUS.ACTIVE) {
      void confirm({
        title: "Suspend this practice?",
        message: `Suspend practice "${name}"?`,
        confirmLabel: "Suspend",
        destructive: true,
      }).then((yes) => {
        if (yes) mutate({ id, status: PRACTICE_STATUS.SUSPENDED });
      });
    } else {
      mutate({ id, status: PRACTICE_STATUS.ACTIVE });
    }
  };

  /**
   * Repeats the practice's current status: the practices API then repeats
   * its call that switches online booking off or on (after a failed one).
   */
  const retryStatus = (id: string, status: PRACTICE_STATUS) =>
    mutate({ id, status });

  return {
    data,
    isLoading,
    loadFailed,
    /** Asks again after a failed load ("Try again"). */
    retry: () => void refetch(),
    query,
    setQuery,
    toggleStatus,
    retryStatus,
    isStatusLoading,
  };
};

export default usePracticesList;
