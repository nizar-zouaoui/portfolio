/**
 * The status words of both apps, in one place: an appointment's status (and
 * who cancelled it), a payment, a doctor application and a practice, with
 * the badge tone of each. The values are the APIs' enum strings.
 */

/** The tone of a status badge (`dn-badge--<tone>`). */
export type BadgeTone =
  | "info"
  | "success"
  | "warning"
  | "error"
  | "neutral"
  | "cancelled";

export type AppointmentStatusValue =
  "BOOKED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
export type CancelledByValue = "PATIENT" | "PRACTICE";
export type PaymentStatusValue = "PENDING" | "PAID" | "FREE";
export type ApplicationStatusValue = "PENDING" | "APPROVED" | "REJECTED";
export type PracticeStatusValue = "ACTIVE" | "SUSPENDED";

/** Booked, Completed, Cancelled, No-show: the one wording of an appointment's status. */
export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatusValue, string> =
  {
    BOOKED: "Booked",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
    NO_SHOW: "No-show",
  };

export const APPOINTMENT_STATUS_TONES: Record<
  AppointmentStatusValue,
  BadgeTone
> = {
  BOOKED: "info",
  COMPLETED: "success",
  CANCELLED: "cancelled",
  NO_SHOW: "warning",
};

export const appointmentStatusLabel = (status: string) =>
  APPOINTMENT_STATUS_LABELS[status as AppointmentStatusValue] ?? status;

/**
 * Who cancelled, as a secondary text under "Cancelled": the practice reads
 * "by the patient" / "by the practice", the patient "by you" / "by the practice".
 */
export const cancelledByText = (
  cancelledBy: CancelledByValue | null | undefined,
  viewer: "practice" | "patient",
) => {
  if (cancelledBy === "PATIENT")
    return viewer === "patient" ? "by you" : "by the patient";
  if (cancelledBy === "PRACTICE") return "by the practice";
  return undefined;
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatusValue, string> = {
  PAID: "Paid",
  PENDING: "Pending",
  FREE: "Free",
};

export const PAYMENT_STATUS_TONES: Record<PaymentStatusValue, BadgeTone> = {
  PAID: "success",
  PENDING: "warning",
  FREE: "neutral",
};

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatusValue, string> =
  {
    PENDING: "Pending",
    APPROVED: "Approved",
    REJECTED: "Rejected",
  };

export const APPLICATION_STATUS_TONES: Record<
  ApplicationStatusValue,
  BadgeTone
> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "error",
};

export const PRACTICE_STATUS_LABELS: Record<PracticeStatusValue, string> = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
};

export const PRACTICE_STATUS_TONES: Record<PracticeStatusValue, BadgeTone> = {
  ACTIVE: "success",
  SUSPENDED: "error",
};
