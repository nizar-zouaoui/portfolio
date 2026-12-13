import { useEffect, useState } from "react";
import { useLoaderData, useRevalidator } from "react-router";

import { PatientJson } from "@nizar-repo/patients-types";
import {
  PaginationQuery,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";
import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import { useConfirm } from "@nizar-repo/ui";
import { useMutation } from "@tanstack/react-query";
import Api from "sdks";

import deleteConfirmation from "helpers/confirmDelete";
import generateApiMessage, {
  apiErrorMessage,
  apiErrorStatus,
} from "helpers/generateApiMessage";
import getInitalQueryParams from "helpers/getInitialQueryParams";
import useOwnSearchParams from "helpers/useOwnSearchParams";

/** The question asked before the practice removes a record's account link. */
export const UNLINK_CONFIRMATION =
  "Unlink this patient record from the online account? The account will no longer see the appointments the practice entered in this record. Its online bookings stay in the record.";

/** What the page says about an archived patient (build step 6b). */
export const ARCHIVED_PATIENT_NOTICE =
  "This patient is archived: hidden from the patient list and from matching suggestions. The medical history, the appointments and any link to an online account are kept, and you can still manage them here.";

/** The API's words when a live online booking is not deleted (used if the answer has none). */
export const LIVE_BOOKING_DELETE_REFUSED =
  "This online booking has not been cancelled and has not begun. Cancel it first, so the patient is told; it can be deleted once cancelled.";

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
    medicalHistory: Awaited<
      ReturnType<typeof Api.medicalHistoriesSDK.getMedicalHistoryDataById>
    >;
    patient: PatientJson;
  };

  // The list comes from the route loader: revalidating runs it again.
  const revalidator = useRevalidator();
  const { toast } = useToastContext();
  const confirm = useConfirm();

  /** The refused delete of a live online booking (proposal P30): shown as a notice above the list. */
  const [refusedDelete, setRefusedDelete] = useState<{
    label: string;
    message: string;
  } | null>(null);

  const {
    mutate: deleteAppointmentMutation,
    isPending: isDeleteLoading,
    variables: deleting,
  } = useMutation({
      mutationFn: async ({ id }: { id: string; label: string }) => {
        await Api.medicalHistoriesSDK.deleteAppointmentData({
          params: {
            id,
          },
        });
      },
      onMutate: () => setRefusedDelete(null),
      onSuccess: () => {
        revalidator.revalidate();
        toast({
          type: "success",
          message: "Successfully deleted the appointment",
          timer: 2000,
        });
      },
      // A live online booking (409): the server's words in a notice above
      // the list, with the way to Online bookings. Anything else: a toast.
      onError: (error, { label }) => {
        if (apiErrorStatus(error) === 409) {
          setRefusedDelete({
            label,
            message: apiErrorMessage(error) ?? LIVE_BOOKING_DELETE_REFUSED,
          });
          return;
        }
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
      deleteAppointmentMutation({ id, label });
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
          params: { id: patient._id },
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
    /** The appointment being deleted: its button shows the spinner. */
    deletingId: isDeleteLoading ? deleting?.id : undefined,
    refusedDelete,
    unlinkAccount,
    isUnlinking,
    restorePatient: () => restorePatientMutation(),
    isRestoring,
  };
};

export default useAppointmentsList;
