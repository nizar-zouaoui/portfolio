import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

import {
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import Api from "sdks";

import confirmDelete from "helpers/confirmDelete";
import generateApiMessage from "helpers/generateApiMessage";
import getInitalQueryParams from "helpers/getInitialQueryParams";

const fetchFunction = (query: PaginationQuery) =>
  Api.patientsSDK.getPatientData({ query });

const deletePatientData = (id: string) =>
  Api.patientsSDK.deletePatientData({ params: { id } });

const usePatientsList = () => {
  const queryClient = useQueryClient();

  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState<PaginationQuery>(
    getInitalQueryParams(searchParams)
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
      {
        replace: true,
      }
    );
  }, [query, setSearchParams]);

  // v5: keepPreviousData became placeholderData; the v3 "loading" status
  // (no data yet) is now "pending".
  const { data, isPending: isLoading } = useQuery({
    queryKey: ["patients", query],
    queryFn: () => fetchFunction(query),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  const { toast } = useToastContext();

  const { mutate: deletePatientMutation, isPending: isDeleteLoading } = useMutation({
    mutationFn: async (id: string) => deletePatientData(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      toast({
        type: "success",
        message: "Successfully deleted the patient",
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

  /** Deletes the patient once the user has confirmed. */
  const deletePatient = (id: string, name: string) => {
    if (confirmDelete(`patient "${name}"`)) deletePatientMutation(id);
  };

  return {
    data,
    isLoading,
    query,
    setQuery,
    deletePatient,
    isDeleteLoading,
  };
};

export default usePatientsList;
