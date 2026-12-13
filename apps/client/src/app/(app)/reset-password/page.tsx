import { APP_NAME } from "@nizar-repo/ui/src/brand";
import { PatientShellPage } from "@nizar-repo/ui/src/components/PatientShell";
import PageHead from "Components/Auth/PageHead";
import ResetPassword from "Components/PasswordReset/ResetPassword";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `Your password - ${APP_NAME}`,
  description: `Choose a new password for your ${APP_NAME} account.`,
  // The page's address never goes to another site (next.config.js also
  // sends the Referrer-Policy header for this page).
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

/**
 * /reset-password (flow f02, steps 04 and 05): opened from a reset link
 * (#token=... in the fragment), in any browser, signed in or not. Public in
 * the proxy.
 */
const ResetPasswordPage = () => (
  <PatientShellPage width="form">
    <PageHead title="Your password" />
    <ResetPassword />
  </PatientShellPage>
);

export default ResetPasswordPage;
