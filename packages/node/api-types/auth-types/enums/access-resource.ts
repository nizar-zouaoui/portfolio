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
  "*" = "*",
}
