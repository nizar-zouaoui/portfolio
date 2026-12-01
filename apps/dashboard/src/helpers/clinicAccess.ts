import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";

/** The role name that may do everything. */
export const GOD_ROLE_NAME = "GOD";

export type ClaimsRole = {
  name?: string;
  accessResources?: { resource?: string; accessPrivilege?: string }[];
};

/**
 * What the dashboard knows about the signed-in account: the claims the Next
 * server answers from its session routes (it reads the httpOnly access
 * token; this page never holds or decodes a token). For display and
 * navigation only: the APIs check the token on every request.
 */
export type AccessClaims = {
  userId?: string;
  email?: string;
  role?: ClaimsRole;
  /** The account's practice (null or absent when it has none). */
  practiceId?: string | null;
};

/**
 * Whether the account may enter the clinic pages (patients, acts,
 * appointments): its role is GOD, or it may read all patients.
 */
export const hasClinicAccess = (payload: AccessClaims | null | undefined): boolean => {
  const role = payload?.role;
  if (!role) return false;
  if (role.name === GOD_ROLE_NAME) return true;

  return (
    Array.isArray(role.accessResources) &&
    role.accessResources.some(
      (entry) =>
        entry?.resource === RESOURCE.PATIENTS &&
        entry?.accessPrivilege === ACCESS_PRIVILEGE.READ_ALL
    )
  );
};

/** A privilege on a resource, as the APIs check it. */
export type Access = { privilege: ACCESS_PRIVILEGE; resource: RESOURCE };

/**
 * Whether the account's role grants exactly `privilege` on `resource`, with
 * the APIs' rule (route-protection's hasAccess): GOD has everything,
 * privileges are literal (READ_ALL does not imply READ) and wildcards count
 * for GOD only. It only decides which screens to offer; the APIs decide.
 */
export const hasPrivilege = (
  payload: AccessClaims | null | undefined,
  { privilege, resource }: Access
): boolean => {
  const role = payload?.role;
  if (!role) return false;
  if (role.name === GOD_ROLE_NAME) return true;
  return (
    Array.isArray(role.accessResources) &&
    role.accessResources.some(
      (entry) =>
        entry?.resource === resource && entry?.accessPrivilege === privilege
    )
  );
};

/** What a member needs to see its own practice (the Practice page). */
export const READ_OWN_PRACTICE: Access = {
  privilege: ACCESS_PRIVILEGE.READ,
  resource: RESOURCE.PRACTICES,
};
/** What a member needs to edit its own practice. */
export const WRITE_OWN_PRACTICE: Access = {
  privilege: ACCESS_PRIVILEGE.WRITE,
  resource: RESOURCE.PRACTICES,
};
/** What an administrator needs to list every practice (the Practices page). */
export const READ_ALL_PRACTICES: Access = {
  privilege: ACCESS_PRIVILEGE.READ_ALL,
  resource: RESOURCE.PRACTICES,
};
/** What an administrator needs to suspend or reactivate a practice. */
export const WRITE_ALL_PRACTICES: Access = {
  privilege: ACCESS_PRIVILEGE.WRITE_ALL,
  resource: RESOURCE.PRACTICES,
};
/** What a doctor needs to see its working hours and the booking settings. */
export const READ_AVAILABILITY: Access = {
  privilege: ACCESS_PRIVILEGE.READ,
  resource: RESOURCE.AVAILABILITY,
};
/** What a doctor needs to change its working hours and the booking settings. */
export const WRITE_AVAILABILITY: Access = {
  privilege: ACCESS_PRIVILEGE.WRITE,
  resource: RESOURCE.AVAILABILITY,
};
/** What a practice member needs to see appointments (the Online bookings page). */
export const READ_APPOINTMENTS: Access = {
  privilege: ACCESS_PRIVILEGE.READ,
  resource: RESOURCE.APPOINTMENTS,
};
/** What a practice member needs to change an appointment (cancel an online booking). */
export const WRITE_APPOINTMENTS: Access = {
  privilege: ACCESS_PRIVILEGE.WRITE,
  resource: RESOURCE.APPOINTMENTS,
};
/** What a practice member needs to find patients (the possible matches of a booking). */
export const READ_ALL_PATIENTS: Access = {
  privilege: ACCESS_PRIVILEGE.READ_ALL,
  resource: RESOURCE.PATIENTS,
};
/** What a practice member needs to create a patient (from a booking). */
export const WRITE_PATIENTS: Access = {
  privilege: ACCESS_PRIVILEGE.WRITE,
  resource: RESOURCE.PATIENTS,
};
/**
 * What a practice member needs to link a booking's account to a patient
 * record or remove a link (with WRITE_APPOINTMENTS to link).
 */
export const WRITE_MEDICAL_HISTORIES: Access = {
  privilege: ACCESS_PRIVILEGE.WRITE,
  resource: RESOURCE.MEDICAL_HISTORIES,
};
/** What an administrator needs to see doctor applications (the Doctor applications page). */
export const READ_ALL_APPLICATIONS: Access = {
  privilege: ACCESS_PRIVILEGE.READ_ALL,
  resource: RESOURCE.DOCTOR_APPLICATIONS,
};
/** What an administrator needs to approve or reject a doctor application. */
export const WRITE_ALL_APPLICATIONS: Access = {
  privilege: ACCESS_PRIVILEGE.WRITE_ALL,
  resource: RESOURCE.DOCTOR_APPLICATIONS,
};
