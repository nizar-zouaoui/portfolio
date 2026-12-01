import { Suspense } from "react";

import { APP_NAME } from "@nizar-repo/ui/src/brand";
import ConfirmEmail from "Components/EmailConfirmation/ConfirmEmail";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `Confirm your email address - ${APP_NAME}`,
  description: `Confirm the email address of your ${APP_NAME} account.`,
  // The page's address never goes to another site (next.config.js also
  // sends the Referrer-Policy header for this page).
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

/**
 * /confirm-email: opened from a confirmation link (#token=... in the
 * fragment), signed in or not, in any browser; and right after sign-up,
 * without a token, to say "check your inbox". Public in the proxy.
 */
const ConfirmEmailPage = () => (
  <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800 flex justify-center px-6 py-12">
    <div className="w-full max-w-lg space-y-8">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Your email address</h1>
      {/* ConfirmEmail reads the return path from the address (useSearchParams). */}
      <Suspense fallback={<p>Loading...</p>}>
        <ConfirmEmail />
      </Suspense>
    </div>
  </main>
);

export default ConfirmEmailPage;
