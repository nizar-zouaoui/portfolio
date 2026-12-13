import React, { useCallback, useState } from "react";
import { useLoaderData } from "react-router";

import { ActJson } from "@nizar-repo/medical-histories-types";
import { PatientJson } from "@nizar-repo/patients-types";
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";
import { Notice } from "@nizar-repo/ui";

import generateApiMessage from "helpers/generateApiMessage";

/** What the add and edit appointment loaders give both pages. */
export type AppointmentPageData = {
  acts: PaginatedResult<ActJson>;
  patient: PatientJson;
};

export const useAppointmentPageData = <T extends AppointmentPageData>() =>
  useLoaderData() as T;

/** The patient's appointments list. */
export const appointmentsListPath = (patient: Pick<PatientJson, "_id">) =>
  `/patients/${patient._id}/medical-histories`;

/**
 * A refused save, above the form where the user is looking (never only a
 * short toast): "The appointment was not saved" with the server's words.
 */
export const useSaveFailure = () => {
  const [failure, setFailure] = useState<React.ReactNode>(null);
  const onError = useCallback((error: unknown) => {
    setFailure(
      <Notice tone="error" role="alert" title="The appointment was not saved">
        {generateApiMessage(error)}
      </Notice>,
    );
  }, []);
  const clear = useCallback(() => setFailure(null), []);
  return { failure, onError, clear };
};
