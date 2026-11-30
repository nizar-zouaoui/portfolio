import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";

/** The states the dashboard shows: an approval whose role grant failed is its own. */
export type DisplayStatus = "PENDING" | "APPROVED" | "ROLE_NOT_GRANTED" | "REJECTED";

export const DISPLAY_STATUS_LABELS: Record<DisplayStatus, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  ROLE_NOT_GRANTED: "Approved, role not granted",
  REJECTED: "Rejected",
};

type Application = { status: DOCTOR_APPLICATION_STATUS; roleGranted?: boolean };

/** The state to show for an application. */
export const displayStatus = ({ status, roleGranted }: Application): DisplayStatus =>
  status === DOCTOR_APPLICATION_STATUS.APPROVED && !roleGranted
    ? "ROLE_NOT_GRANTED"
    : status;

export const displayStatusLabel = (application: Application) =>
  DISPLAY_STATUS_LABELS[displayStatus(application)] ?? application.status;
