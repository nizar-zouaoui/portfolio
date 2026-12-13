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
import getInitalQueryParams from "helpers/getInitialQueryParams";
import useOwnSearchParams from "helpers/useOwnSearchParams";

import { apiErrorText } from "../actErrors";

/** Active acts by default; the archived ones while "Show archived" is on. */
const fetchFunction = (query: PaginationQuery, showArchived: boolean) =>
  Api.medicalHistoriesSDK.getActsPaginated({
    query: showArchived ? { ...query, archived: "true" } : query,
  });

/** The question asked before an archived act is restored (proposal: Restore asks first, like Archive). */
export const restoreActConfirmation = (name: string) =>
  `Restore act "${name}"? It will be listed again among the acts and can be chosen in new appointments. It comes back in online booking only if it is bookable online.`;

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

  const { data, isPending, isError, refetch, isRefetching } = useQuery({
    queryKey: ["acts", query, showArchived],
    queryFn: () => fetchFunction(query, showArchived),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  const { toast } = useToastContext();
  const confirm = useConfirm();

  const { mutate: archiveActMutation, isPending: isArchiveLoading } =
    useMutation({
      mutationFn: async (id: string) =>
        Api.medicalHistoriesSDK.deleteActData({ params: { id } }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["acts"] });
        toast({ type: "success", message: "The act is archived" });
      },
      // The list stays as it was; the API's words say why.
      onError: (error) =>
        toast({
          type: "error",
          message: "The act could not be archived",
          text: apiErrorText(error),
        }),
    });

  const { mutate: restoreActMutation, isPending: isRestoreLoading } =
    useMutation({
      mutationFn: async (id: string) =>
        Api.medicalHistoriesSDK.restoreAct({ params: { id } }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["acts"] });
        toast({ type: "success", message: "The act is restored" });
      },
      // A name taken by an active act: the API's message says what to do.
      onError: (error) =>
        toast({
          type: "error",
          message: "The act could not be restored",
          text: apiErrorText(error),
        }),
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

  /** Restores the act once the user has confirmed. */
  const restoreAct = async (id: string, name: string) => {
    if (
      await confirm({
        title: "Restore this act?",
        message: restoreActConfirmation(name),
        confirmLabel: "Restore",
        icon: "restore",
      })
    )
      restoreActMutation(id);
  };

  return {
    data,
    isLoading: isPending,
    isError,
    refetch,
    isRefetching,
    query,
    setQuery,
    showArchived,
    setShowArchived,
    archiveAct,
    restoreAct,
    isBusy: isArchiveLoading || isRestoreLoading,
  };
};

export default useActsList;
