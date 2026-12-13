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

import {
  archiveConfirmation,
  archivePatientConfirmation,
} from "helpers/archive";
import generateApiMessage from "helpers/generateApiMessage";
import getInitalQueryParams from "helpers/getInitialQueryParams";
import useOwnSearchParams from "helpers/useOwnSearchParams";

/** Active patients by default; the archived ones while "Show archived" is on. */
const fetchFunction = (query: PaginationQuery, showArchived: boolean) =>
  Api.patientsSDK.getPatientData({
    query: showArchived ? { ...query, archived: "true" } : query,
  });

/** DELETE /patients/:id archives the patient. */
const archivePatientData = (id: string) =>
  Api.patientsSDK.deletePatientData({ params: { id } });

const usePatientsList = () => {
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

  /** Switches between active and archived patients, from the first page. */
  const setShowArchived = (value: boolean) => {
    setShowArchivedState(value);
    setQuery((current) => ({ ...current, page: 1 }));
  };

  // v5: keepPreviousData became placeholderData; the v3 "loading" status
  // (no data yet) is now "pending".
  const { data, isPending: isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ["patients", query, showArchived],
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

  const {
    mutate: archivePatientMutation,
    isPending: isArchiveLoading,
    variables: archivingId,
  } =
    useMutation({
      mutationFn: async (id: string) => archivePatientData(id),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["patients"] });
        toast({
          type: "success",
          message: "The patient is archived",
          timer: 2000,
        });
      },
      onError,
    });

  const {
    mutate: restorePatientMutation,
    isPending: isRestoreLoading,
    variables: restoringId,
  } =
    useMutation({
      mutationFn: async (id: string) =>
        Api.patientsSDK.restorePatient({ params: { id } }),
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["patients"] });
        toast({
          type: "success",
          message: "The patient is restored",
          timer: 2000,
        });
      },
      // The same identity on an active patient: the API's message says what to do.
      onError,
    });

  /** Archives the patient once the user has confirmed. */
  const archivePatient = async (id: string, name: string) => {
    if (
      await confirm(
        archiveConfirmation(
          "Archive this patient?",
          archivePatientConfirmation(name),
        ),
      )
    )
      archivePatientMutation(id);
  };

  return {
    data,
    isLoading,
    query,
    setQuery,
    showArchived,
    setShowArchived,
    archivePatient,
    restorePatient: (id: string) => restorePatientMutation(id),
    isBusy: isArchiveLoading || isRestoreLoading,
    /** The patient being archived or restored: its button shows the spinner. */
    pendingId: isArchiveLoading
      ? archivingId
      : isRestoreLoading
        ? restoringId
        : undefined,
    /** The list could not be loaded, and is not being asked again (proposal P25). */
    loadFailed: isError && !isFetching,
    retry: () => void refetch(),
  };
};

export default usePatientsList;
