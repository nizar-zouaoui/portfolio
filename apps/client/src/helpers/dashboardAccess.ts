import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import type { SessionClaims } from "@nizar-repo/auth-types/security/claims";

/**
 * Whether a session's claims open the dashboard's clinic pages, by the
 * dashboard's own rule (apps/dashboard helpers/clinicAccess): the GOD role,
 * or READ_ALL on PATIENTS (a doctor and every higher role). A patient, and a
 * dentist whose application is not approved yet, have neither.
 *
 * It decides only whether to show a link: the claims come from the Next
 * server's reading of the verified, httpOnly session token, and the
 * dashboard and the APIs refuse an account without access on their own.
 */
export const claimsOpenDashboard = (
  claims: Pick<SessionClaims, "role"> | null | undefined
): boolean => {
  const role = claims?.role;
  if (!role) return false;
  if (role.name === "GOD") return true;
  return (
    Array.isArray(role.accessResources) &&
    role.accessResources.some(
      (entry) =>
        entry?.resource === RESOURCE.PATIENTS &&
        entry?.accessPrivilege === ACCESS_PRIVILEGE.READ_ALL
    )
  );
};
