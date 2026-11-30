import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";

import { DisplayStatus, displayStatus, displayStatusLabel } from "./applicationStatus";

const STYLES: Record<DisplayStatus, string> = {
  PENDING: "bg-warning-100 text-warning-800 dark:bg-warning-900 dark:text-warning-200",
  APPROVED: "bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-200",
  ROLE_NOT_GRANTED:
    "bg-warning-100 text-warning-800 dark:bg-warning-900 dark:text-warning-200",
  REJECTED: "bg-error-100 text-error-800 dark:bg-error-900 dark:text-error-200",
};

/** A coloured badge with the application's status. */
export const ApplicationStatusBadge = (application: {
  status: DOCTOR_APPLICATION_STATUS;
  roleGranted?: boolean;
}) => (
  <span
    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${STYLES[displayStatus(application)] ?? ""}`}
  >
    {displayStatusLabel(application)}
  </span>
);
