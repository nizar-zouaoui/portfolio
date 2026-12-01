export enum ACCESS_PRIVILEGE {
  READ = "READ",
  READ_ALL = "READ_ALL",
  WRITE = "WRITE",
  WRITE_ALL = "WRITE_ALL",
  DELETE = "DELETE",
  DELETE_ALL = "DELETE_ALL",
  "*" = "*",
}
export enum RESOURCE {
  AUTH = "AUTH",
  USERS = "USERS",
  ROLES = "ROLES",
  PATIENTS = "PATIENTS",
  ACTS = "ACTS",
  APPOINTMENTS = "APPOINTMENTS",
  MEDICAL_HISTORIES = "MEDICAL_HISTORIES",
  PRACTICES = "PRACTICES",
  /** Doctor applications in the practices API (administrators only). */
  DOCTOR_APPLICATIONS = "DOCTOR_APPLICATIONS",
  /**
   * Making an account a doctor of a practice in one step (the auth API's
   * POST /users/:id/practice-membership). Only the practices API's service
   * token carries it; no default role has it, and the route also requires
   * that service token itself.
   */
  PRACTICE_MEMBERSHIPS = "PRACTICE_MEMBERSHIPS",
  /**
   * A doctor's own working hours and closed days, and the practice's booking
   * settings, in the medical-histories API. DOCTOR has READ and WRITE.
   */
  AVAILABILITY = "AVAILABILITY",
  /**
   * Switching a practice's online booking off or on when an administrator
   * suspends or reactivates it (the medical-histories API's
   * POST /booking-settings/suspension). Only the practices API's service
   * token carries it; no default role has it, and the route also requires
   * that service token itself.
   */
  BOOKING_SUSPENSIONS = "BOOKING_SUSPENSIONS",
  /**
   * Queueing an email in the notifications API (POST /emails). Only the
   * service tokens of the auth, medical-histories and practices APIs carry
   * it; no default role has it, and the route also requires one of those
   * service tokens itself.
   */
  EMAILS = "EMAILS",
  /**
   * An account's contact details (address and names) in the auth API
   * (GET /users/:id/contact), read when an email is sent. Only the
   * notifications API's service token carries it; no default role has it,
   * and the route also requires that service token itself.
   */
  USER_CONTACTS = "USER_CONTACTS",
  /**
   * Whether an account's email address is confirmed, in the auth API
   * (GET /users/:id/email-confirmation), read when a practice links the
   * account to a patient record. Only the medical-histories API's service
   * token carries it; no default role has it, and the route also requires
   * that service token itself.
   */
  EMAIL_CONFIRMATIONS = "EMAIL_CONFIRMATIONS",
  /**
   * The names a booking email shows (the practice's name and its doctor's
   * display name), in the practices API
   * (GET /practices/:id/email-details). Only the medical-histories API's
   * service token carries it; no default role has it, and the route also
   * requires that service token itself.
   */
  PRACTICE_EMAIL_DETAILS = "PRACTICE_EMAIL_DETAILS",
  "*" = "*",
}
