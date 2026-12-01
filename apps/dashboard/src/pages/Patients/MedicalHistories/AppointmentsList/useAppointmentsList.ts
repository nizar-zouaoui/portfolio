import { useEffect, useState } from "react";
import { useLoaderData, useRevalidator } from "react-router";

import { MedicalHistoryRouteTypes } from "@nizar-repo/medical-histories-types";
import { LeanPatientDocument } from "@nizar-repo/patients-types";
import {
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useConfirm } from "@nizar-repo/ui";
import { useMutation } from "@tanstack/react-query";
import Api from "sdks";

import deleteConfirmation from "helpers/confirmDelete";
import generateApiMessage from "helpers/generateApiMessage";
import getInitalQueryParams from "helpers/getInitialQueryParams";
import useOwnSearchParams from "helpers/useOwnSearchParams";

/** The question asked before the practice removes a record's account link. */
export const UNLINK_CONFIRMATION =
  "Unlink this patient record from the online account? The account will no longer see the appointments the practice entered in this record. Its online bookings stay in the record.";

/** What the page says about an archived patient (build step 6b). */
export const ARCHIVED_PATIENT_NOTICE =
  "This patient is archived: hidden from the patient list and from matching suggestions. The medical history, the appointments and any link to an online account are kept, and you can still manage them here.";

export const STILL_LINKED_MESSAGE =
  "This record was linked to an online account again meanwhile. Check it before unlinking again.";

const useAppointmentsList = () => {
  const [searchParams, setSearchParams] = useOwnSearchParams();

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
      },
    );
  }, [query, setSearchParams]);

  const { medicalHistory, patient } = useLoaderData() as {
    medicalHistory: MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["response"];
    patient: LeanPatientDocument;
  };

  // The list comes from the route loader: revalidating runs it again.
  const revalidator = useRevalidator();
  const { toast } = useToastContext();
  const confirm = useConfirm();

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
      // The server's message, for example "cancel it first" for an online
      // booking that is still booked: long enough to be read.
      onError: (error) => {
        toast({
          type: "error",
          message: generateApiMessage(error),
          timer: 6000,
        });
      },
    });

  /** Deletes the appointment once the user has confirmed. */
  const deleteAppointment = async (id: string, label: string) => {
    if (
      await confirm(
        deleteConfirmation(
          "Delete this appointment?",
          `appointment of ${label}`,
        ),
      )
    )
      deleteAppointmentMutation(id);
  };

  const { mutate: unlinkMutation, isPending: isUnlinking } = useMutation({
    mutationFn: () =>
      Api.medicalHistoriesSDK.unlinkMedicalHistory({
        params: { id: patient.medicalHistoryId },
      }),
    onSuccess: (result) => {
      revalidator.revalidate();
      // The answer is read after the write: linked again meanwhile.
      if (result?.linked)
        toast({ type: "error", message: STILL_LINKED_MESSAGE, timer: 4000 });
      else
        toast({
          type: "success",
          message: "The online account is no longer linked",
          timer: 2000,
        });
    },
    onError: (error) => {
      toast({ type: "error", message: generateApiMessage(error), timer: 2000 });
    },
  });

  const { mutate: restorePatientMutation, isPending: isRestoring } =
    useMutation({
      mutationFn: () =>
        Api.patientsSDK.restorePatient({
          params: { id: patient._id.toString() },
        }),
      onSuccess: () => {
        revalidator.revalidate();
        toast({
          type: "success",
          message: "The patient is restored",
          timer: 2000,
        });
      },
      // The same identity on an active patient: the API's message says what to do.
      onError: (error) => {
        toast({
          type: "error",
          message: generateApiMessage(error),
          timer: 4000,
        });
      },
    });

  /** Removes the record's account link once the user has confirmed. */
  const unlinkAccount = async () => {
    if (
      await confirm({
        title: "Unlink the online account?",
        message: UNLINK_CONFIRMATION,
        confirmLabel: "Unlink",
        destructive: true,
      })
    )
      unlinkMutation();
  };

  return {
    medicalHistory,
    patient,
    query,
    setQuery,
    deleteAppointment,
    isDeleteLoading,
    unlinkAccount,
    isUnlinking,
    restorePatient: () => restorePatientMutation(),
    isRestoring,
  };
};

export default useAppointmentsList;
