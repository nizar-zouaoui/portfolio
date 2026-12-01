import { APP_NAME } from "@nizar-repo/ui/src/brand";
import ForgotPassword from "Components/PasswordReset/ForgotPassword";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `Forgot your password? - ${APP_NAME}`,
  description: `Ask for a link to choose a new ${APP_NAME} password.`,
  robots: { index: false, follow: false },
};

/** /forgot-password: asks for a reset link. Public in the proxy (whoever forgot their password cannot sign in). */
const ForgotPasswordPage = () => (
  <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800 flex justify-center px-6 py-12">
    <div className="w-full max-w-lg space-y-8">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Forgot your password?</h1>
      <ForgotPassword />
    </div>
  </main>
);

export default ForgotPasswordPage;
