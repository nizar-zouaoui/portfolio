"use client";

import { useEffect } from "react";

import { DoctorPageFailedMessage } from "./DoctorMessages";

/**
 * The error page of /doctors/[slug] (proposal P1, board f03-03g): the
 * practices API failed while the page was made. "Try again" makes the page
 * again; "Back to the doctor search" leaves. Nothing of the error is shown.
 */
export default function DoctorPageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("The dentist's page could not be loaded", error);
  }, [error]);
  return <DoctorPageFailedMessage onRetry={retry} />;
}
