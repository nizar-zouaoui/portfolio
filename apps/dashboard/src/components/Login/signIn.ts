import { patientSiteHref } from "components/Layout/useLayout";

/** The dashboard's sign-in card shows the first two tips (board f07-02). */
export const DASHBOARD_SIGN_IN_TIPS = {
  title: "Sign-in tips:",
  items: ["Use the email address associated with your account", "Password is case-sensitive"],
} as const;

/** The patient site's sign-up (same site, another app): a plain link. */
export const patientSignUpHref = () => `${patientSiteHref()}sign-up`;
