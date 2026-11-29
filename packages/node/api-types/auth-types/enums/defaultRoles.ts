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
 * Doctor: full access to the clinic data (patients, acts, appointments,
 * medical histories), nothing on users and roles. Includes READ_ALL on
 * PATIENTS, which is what the dashboard checks to let an account in.
 */
export const doctorRole: IRole = {
  name: DEFAULT_ROLES_NAMES.DOCTOR,
  // No flatMap: the CommonJS build targets ES2015.
  accessResources: ([] as IAccessResource[]).concat(
    ...CLINIC_RESOURCES.map((resource) =>
      CLINIC_PRIVILEGES.map(
        (accessPrivilege): IAccessResource => ({ resource, accessPrivilege })
      )
    )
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
