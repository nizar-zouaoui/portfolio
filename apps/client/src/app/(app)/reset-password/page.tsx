import { APP_NAME } from "@nizar-repo/ui/src/brand";
import ResetPassword from "Components/PasswordReset/ResetPassword";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `Choose a new password - ${APP_NAME}`,
  description: `Choose a new password for your ${APP_NAME} account.`,
  // The page's address never goes to another site (next.config.js also
  // sends the Referrer-Policy header for this page).
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

/**
 * /reset-password: opened from a reset link (#token=... in the fragment),
 * in any browser, signed in or not. Public in the proxy.
 */
const ResetPasswordPage = () => (
  <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800 flex justify-center px-6 py-12">
    <div className="w-full max-w-lg space-y-8">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Your password</h1>
      <ResetPassword />
    </div>
  </main>
);

export default ResetPasswordPage;
