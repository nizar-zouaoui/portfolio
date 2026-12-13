import { Suspense } from "react";

import { APP_NAME } from "@nizar-repo/ui/src/brand";
import { PatientShellPage } from "@nizar-repo/ui/src/components/PatientShell";
import PageHead from "Components/Auth/PageHead";
import ConfirmEmail from "Components/EmailConfirmation/ConfirmEmail";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `Your email address - ${APP_NAME}`,
  description: `Confirm the email address of your ${APP_NAME} account.`,
  // The page's address never goes to another site (next.config.js also
  // sends the Referrer-Policy header for this page).
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

/**
 * /confirm-email (flow f01, steps 03 to 05): opened from a confirmation link
 * (#token=... in the fragment), signed in or not, in any browser; and right
 * after sign-up, without a token, to say "check your inbox". Public in the
 * proxy.
 */
const ConfirmEmailPage = () => (
  <PatientShellPage width="form">
    <PageHead title="Your email address" />
    {/* ConfirmEmail reads the return path from the address (useSearchParams). */}
    <Suspense fallback={null}>
      <ConfirmEmail />
    </Suspense>
  </PatientShellPage>
);

export default ConfirmEmailPage;
