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
  Api.medicalHistoriesSDK.getActsPaginated({ query });

const useActsList = () => {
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
    queryKey: ["acts", query],
    queryFn: () => fetchFunction(query),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });
  const { toast } = useToastContext();

  const { mutate: deleteActMutation, isPending: isDeleteLoading } = useMutation({
    mutationFn: async (id: string) =>
      Api.medicalHistoriesSDK.deleteActData({ params: { id } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["acts"] });
      toast({
        type: "success",
        message: "Successfully deleted the act",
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

  /** Deletes the act once the user has confirmed. */
  const deleteAct = (id: string, name: string) => {
    if (confirmDelete(`act "${name}"`)) deleteActMutation(id);
  };

  return {
    data,
    isLoading,
    query,
    setQuery,
    deleteAct,
    isDeleteLoading,
  };
};

export default useActsList;
