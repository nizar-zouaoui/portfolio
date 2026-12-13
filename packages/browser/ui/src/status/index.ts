/**
 * The status words of both apps, in one place: an appointment's status (and
 * who cancelled it), a payment, a doctor application and a practice, with
 * the badge tone of each. The values are the APIs' enum strings.
 */

/** The tone of a status badge (`dn-badge--<tone>`). */
export type BadgeDesignTone =
  | "info"
  | "success"
  | "warning"
  | "error"
  | "neutral"
  | "cancelled";

/**
 * A badge tone: one of the design's, or an old colour name kept for the pages
 * that still pass one (blue info, green success, amber warning, red error,
 * grey neutral).
 */
export type BadgeTone =
  | BadgeDesignTone
  /** @deprecated Use "info". */
  | "blue"
  /** @deprecated Use "success". */
  | "green"
  /** @deprecated Use "neutral". */
  | "grey"
  /** @deprecated Use "warning". */
  | "amber"
  /** @deprecated Use "error". */
  | "red";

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
  BadgeDesignTone
> = {
  BOOKED: "info",
  COMPLETED: "success",
  CANCELLED: "cancelled",
  NO_SHOW: "warning",
};

/** The statuses in the order lists and legends show them. */
export const APPOINTMENT_STATUS_ORDER: AppointmentStatusValue[] = [
  "BOOKED",
  "COMPLETED",
  "NO_SHOW",
  "CANCELLED",
];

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

export const PAYMENT_STATUS_TONES: Record<PaymentStatusValue, BadgeDesignTone> = {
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
  BadgeDesignTone
> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "error",
};

export const PRACTICE_STATUS_LABELS: Record<PracticeStatusValue, string> = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
};

export const PRACTICE_STATUS_TONES: Record<PracticeStatusValue, BadgeDesignTone> = {
  ACTIVE: "success",
  SUSPENDED: "error",
};
