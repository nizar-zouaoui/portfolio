import useToastContext from "@nizar-repo/toast/Context/useToastContext";
import useAuth from "contexts/AuthContext/useAuth";

import { GOD_ROLE_NAME } from "helpers/clinicAccess";

/** The role's word in the user menu ("Dentist", "Administrator"); none for any other role. */
const ROLE_WORDS: Record<string, string> = {
  [GOD_ROLE_NAME]: "Administrator",
  DOCTOR: "Dentist",
};

/** The patient site's landing page (the dashboard is served under /dashboard on the same origin). */
export const patientSiteHref = () => `${window.location.origin}/`;

/** What the frame needs from the session: who is signed in, and the toasts. */
const useLayout = () => {
  const { isAuthenticated, hasClinicAccess, claims, userData, logout } = useAuth();
  const { toasts } = useToastContext();
  const email = userData?.email ?? claims?.email ?? undefined;
  const name = userData?.username || claims?.username || email || "Account";
  const roleName = claims?.role?.name ? ROLE_WORDS[claims.role.name] : undefined;
  return {
    isAuthenticated,
    hasClinicAccess,
    toasts,
    account: isAuthenticated ? { name, email, roleName, onSignOut: logout } : undefined,
  };
};

export default useLayout;
