import { APP_NAME } from "@nizar-repo/ui/src/brand";
import { PatientShellPage } from "@nizar-repo/ui/src/components/PatientShell";
import ForgotPassword from "Components/PasswordReset/ForgotPassword";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `Forgot your password? - ${APP_NAME}`,
  description: `Ask for a link to choose a new ${APP_NAME} password.`,
  robots: { index: false, follow: false },
};

/**
 * /forgot-password (flow f02, steps 02 and 03): asks for a reset link.
 * Public in the proxy (whoever forgot their password cannot sign in).
 */
const ForgotPasswordPage = () => (
  <PatientShellPage width="form">
    <ForgotPassword />
  </PatientShellPage>
);

export default ForgotPasswordPage;
