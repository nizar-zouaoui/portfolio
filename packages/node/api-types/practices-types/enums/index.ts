/** Whether a practice is in service. Only an administrator changes it. */
export enum PRACTICE_STATUS {
  ACTIVE = "ACTIVE",
  SUSPENDED = "SUSPENDED",
}

/**
 * Where a doctor application stands. PENDING until an administrator decides;
 * APPROVED created the practice; REJECTED carries the reason.
 */
export enum DOCTOR_APPLICATION_STATUS {
  PENDING = "PENDING",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}
