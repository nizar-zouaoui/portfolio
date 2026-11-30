import { useEffect, useState } from "react";
import { useLoaderData, useRevalidator, useSearchParams } from "react-router";

import { MedicalHistoryRouteTypes } from "@nizar-repo/medical-histories-types";
import { LeanPatientDocument } from "@nizar-repo/patients-types";
import {
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useMutation } from "@tanstack/react-query";
import Api from "sdks";

import confirmDelete from "helpers/confirmDelete";
import generateApiMessage from "helpers/generateApiMessage";
import getInitalQueryParams from "helpers/getInitialQueryParams";

const useAppointmentsList = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Newest appointment first unless the URL says otherwise.
  const [query, setQuery] = useState<PaginationQuery>({
    ...getInitalQueryParams(searchParams),
    ["sort-field"]: searchParams.get("sort-field") || "startsAt",
  });

  useEffect(() => {
    setSearchParams(
      {
        page: (query.page || 1).toString(),
        limit: (query.limit || 10).toString(),
        keyword: query.keyword || "",
        ["sort-direction"]: query["sort-direction"] || SortDirection.desc,
        ["sort-field"]: query["sort-field"] || "startsAt",
      },
      {
        replace: true,
      }
    );
  }, [query, setSearchParams]);

  const { medicalHistory, patient } = useLoaderData() as {
    medicalHistory: MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["response"];
    patient: LeanPatientDocument;
  };

  // The list comes from the route loader: revalidating runs it again.
  const revalidator = useRevalidator();
  const { toast } = useToastContext();

  const { mutate: deleteAppointmentMutation, isPending: isDeleteLoading } =
    useMutation({
      mutationFn: async (id: string) => {
        await Api.medicalHistoriesSDK.deleteAppointmentData({
          params: {
            id,
          },
        });
      },
      onSuccess: () => {
        revalidator.revalidate();
        toast({
          type: "success",
          message: "Successfully deleted the appointment",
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

  /** Deletes the appointment once the user has confirmed. */
  const deleteAppointment = (id: string, label: string) => {
    if (confirmDelete(`appointment of ${label}`)) deleteAppointmentMutation(id);
  };

  return {
    medicalHistory,
    patient,
    query,
    setQuery,
    deleteAppointment,
    isDeleteLoading,
  };
};

export default useAppointmentsList;
