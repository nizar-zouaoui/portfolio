import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";

/** The role name that may do everything. */
export const GOD_ROLE_NAME = "GOD";

export type TokenRole = {
  name?: string;
  accessResources?: { resource?: string; accessPrivilege?: string }[];
};

export type TokenPayload = {
  userId?: string;
  email?: string;
  role?: TokenRole;
  /** The account's practice (absent when it has none). */
  practiceId?: string;
  exp?: number;
};

/**
 * Reads the payload of a JWT. The signature is NOT checked: the APIs check it
 * on every request, the browser only needs to know which screens to offer.
 * Returns null for anything that is not a three-part token with a JSON
 * object payload.
 */
export const decodeTokenPayload = (
  token: string | null | undefined
): TokenPayload | null => {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const payload: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as TokenPayload)
      : null;
  } catch {
    return null;
  }
};

/**
 * Whether the account may enter the clinic pages (patients, acts,
 * appointments): its role is GOD, or it may read all patients.
 */
export const hasClinicAccess = (payload: TokenPayload | null): boolean => {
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

export const tokenHasClinicAccess = (token: string | null | undefined) =>
  hasClinicAccess(decodeTokenPayload(token));

/** A privilege on a resource, as the APIs check it. */
export type Access = { privilege: ACCESS_PRIVILEGE; resource: RESOURCE };

/**
 * Whether the account's role grants exactly `privilege` on `resource`, with
 * the APIs' rule (route-protection's hasAccess): GOD has everything,
 * privileges are literal (READ_ALL does not imply READ) and wildcards count
 * for GOD only. It only decides which screens to offer; the APIs decide.
 */
export const hasPrivilege = (
  payload: TokenPayload | null,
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
