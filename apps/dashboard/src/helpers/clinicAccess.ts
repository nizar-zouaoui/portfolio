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
