import { ACCESS_PRIVILEGE, RESOURCE } from "./access-resource";
import { IAccessResource, IRole } from "../models/roles";

export enum DEFAULT_ROLES_NAMES {
  GOD = "GOD",
  DOCTOR = "DOCTOR",
  USER = "USER",
}

/** Administrator: every privilege on every resource. */
export const godRole: IRole = {
  name: DEFAULT_ROLES_NAMES.GOD,
  accessResources: [
    {
      resource: RESOURCE["*"],
      accessPrivilege: ACCESS_PRIVILEGE["*"],
    },
  ],
};

/** The resources a doctor works with. */
export const CLINIC_RESOURCES = [
  RESOURCE.PATIENTS,
  RESOURCE.ACTS,
  RESOURCE.APPOINTMENTS,
  RESOURCE.MEDICAL_HISTORIES,
] as const;

/** What a doctor may do on each clinic resource (privileges are literal). */
export const CLINIC_PRIVILEGES = [
  ACCESS_PRIVILEGE.READ,
  ACCESS_PRIVILEGE.READ_ALL,
  ACCESS_PRIVILEGE.WRITE,
  ACCESS_PRIVILEGE.WRITE_ALL,
  ACCESS_PRIVILEGE.DELETE,
] as const;

/**
 * What a doctor may do on PRACTICES: read and edit its own practice (the
 * practice in its token). Listing every practice and changing a practice's
 * status (READ_ALL, WRITE_ALL) stay with administrators.
 */
export const doctorPracticeAccessResources: IAccessResource[] = [
  { resource: RESOURCE.PRACTICES, accessPrivilege: ACCESS_PRIVILEGE.READ },
  { resource: RESOURCE.PRACTICES, accessPrivilege: ACCESS_PRIVILEGE.WRITE },
];

/**
 * What a doctor may do on AVAILABILITY: read and change its own working
 * hours and closed days, and its practice's booking settings.
 */
export const doctorAvailabilityAccessResources: IAccessResource[] = [
  { resource: RESOURCE.AVAILABILITY, accessPrivilege: ACCESS_PRIVILEGE.READ },
  { resource: RESOURCE.AVAILABILITY, accessPrivilege: ACCESS_PRIVILEGE.WRITE },
];

/**
 * Doctor: full access to the clinic data (patients, acts, appointments,
 * medical histories), read and write on its own practice and on its working
 * hours and booking settings, nothing on users and roles. Includes READ_ALL
 * on PATIENTS, which is what the dashboard checks to let an account in.
 */
export const doctorRole: IRole = {
  name: DEFAULT_ROLES_NAMES.DOCTOR,
  // No flatMap: the CommonJS build targets ES2015.
  accessResources: ([] as IAccessResource[]).concat(
    ...CLINIC_RESOURCES.map((resource) =>
      CLINIC_PRIVILEGES.map(
        (accessPrivilege): IAccessResource => ({ resource, accessPrivilege })
      )
    ),
    doctorPracticeAccessResources,
    doctorAvailabilityAccessResources
  ),
};

/**
 * Signed-up account (the future patient): no privilege. It can still read and
 * edit its own profile and refresh its token, because those routes only
 * require a valid token.
 */
export const userRole: IRole = {
  name: DEFAULT_ROLES_NAMES.USER,
  accessResources: [],
};

export const defaultRoles: IRole[] = [godRole, doctorRole, userRole];

/** USER's permissions before the doctor role existed (seed migrates them). */
export const legacyUserRoleAccessResources: IAccessResource[] = [
  { resource: RESOURCE["*"], accessPrivilege: ACCESS_PRIVILEGE.READ },
];
