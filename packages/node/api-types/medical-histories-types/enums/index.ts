export enum PAYMENT_STATUS {
  PENDING = "PENDING",
  PAID = "PAID",
  FREE = "FREE",
}

/** Where an appointment stands. */
export enum APPOINTMENT_STATUS {
  BOOKED = "BOOKED",
  CANCELLED = "CANCELLED",
  COMPLETED = "COMPLETED",
  NO_SHOW = "NO_SHOW",
}

/**
 * Who made the appointment: the practice (the dashboard) or the patient
 * (online booking, a later step). Never written by a request.
 */
export enum APPOINTMENT_SOURCE {
  ONLINE = "ONLINE",
  PRACTICE = "PRACTICE",
}

/** Length of an appointment created without an explicit end. */
export const DEFAULT_APPOINTMENT_MINUTES = 30;
