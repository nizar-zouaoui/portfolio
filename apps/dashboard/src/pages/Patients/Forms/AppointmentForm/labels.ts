import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";

const LABELS: Record<APPOINTMENT_STATUS, string> = {
  [APPOINTMENT_STATUS.BOOKED]: "Booked",
  [APPOINTMENT_STATUS.CANCELLED]: "Cancelled",
  [APPOINTMENT_STATUS.COMPLETED]: "Completed",
  [APPOINTMENT_STATUS.NO_SHOW]: "No show",
};

/** How an appointment status reads in the dashboard. */
export const appointmentStatusLabel = (status: APPOINTMENT_STATUS) =>
  LABELS[status] ?? status;

/** "15 minutes", "1 hour", "1 hour 30 minutes". */
export const durationLabel = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [
    hours && `${hours} hour${hours > 1 ? "s" : ""}`,
    rest && `${rest} minutes`,
  ]
    .filter(Boolean)
    .join(" ");
};
