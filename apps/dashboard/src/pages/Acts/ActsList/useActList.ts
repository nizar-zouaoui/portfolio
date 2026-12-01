import { useEffect, useState } from "react";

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

import { archiveActConfirmation, archiveConfirmation } from "helpers/archive";
import generateApiMessage from "helpers/generateApiMessage";
import getInitalQueryParams from "helpers/getInitialQueryParams";
import useOwnSearchParams from "helpers/useOwnSearchParams";

/** Active acts by default; the archived ones while "Show archived" is on. */
const fetchFunction = (query: PaginationQuery, showArchived: boolean) =>
  Api.medicalHistoriesSDK.getActsPaginated({
    query: showArchived ? { ...query, archived: "true" } : query,
  });

const useActsList = () => {
  const queryClient = useQueryClient();

  const [searchParams, setSearchParams] = useOwnSearchParams();

  const [query, setQuery] = useState<PaginationQuery>(
    getInitalQueryParams(searchParams),
  );
  const [showArchived, setShowArchivedState] = useState(
    searchParams.get("archived") === "true",
  );

  useEffect(() => {
    setSearchParams(
      {
        page: (query.page || 1).toString(),
        limit: (query.limit || 10).toString(),
        keyword: query.keyword || "",
        ["sort-direction"]: query["sort-direction"] || SortDirection.desc,
        ["sort-field"]: query["sort-field"] || "createdAt",
        ...(showArchived && { archived: "true" }),
      },
      {
        replace: true,
      },
    );
  }, [query, showArchived, setSearchParams]);

  /** Switches between active and archived acts, from the first page. */
  const setShowArchived = (value: boolean) => {
    setShowArchivedState(value);
    setQuery((current) => ({ ...current, page: 1 }));
  };

  // v5: keepPreviousData became placeholderData; the v3 "loading" status
  // (no data yet) is now "pending".
  const { data, isPending: isLoading } = useQuery({
    queryKey: ["acts", query, showArchived],
    queryFn: () => fetchFunction(query, showArchived),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  const { toast } = useToastContext();
  const confirm = useConfirm();
  const onError = (error: unknown) => {
    toast({
      type: "error",
      message: generateApiMessage(error),
      timer: 4000,
    });
  };

  const { mutate: archiveActMutation, isPending: isArchiveLoading } =
    useMutation({
      mutationFn: async (id: string) =>
        Api.medicalHistoriesSDK.deleteActData({ params: { id } }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["acts"] });
        toast({
          type: "success",
          message: "The act is archived",
          timer: 2000,
        });
      },
      onError,
    });

  const { mutate: restoreActMutation, isPending: isRestoreLoading } =
    useMutation({
      mutationFn: async (id: string) =>
        Api.medicalHistoriesSDK.restoreAct({ params: { id } }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["acts"] });
        toast({
          type: "success",
          message: "The act is restored",
          timer: 2000,
        });
      },
      // A name taken by an active act: the API's message says what to do.
      onError,
    });

  /** Archives the act once the user has confirmed. */
  const archiveAct = async (id: string, name: string) => {
    if (
      await confirm(
        archiveConfirmation("Archive this act?", archiveActConfirmation(name)),
      )
    )
      archiveActMutation(id);
  };

  return {
    data,
    isLoading,
    query,
    setQuery,
    showArchived,
    setShowArchived,
    archiveAct,
    restoreAct: (id: string) => restoreActMutation(id),
    isBusy: isArchiveLoading || isRestoreLoading,
  };
};

export default useActsList;
