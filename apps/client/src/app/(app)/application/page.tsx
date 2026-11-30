import { APP_NAME } from "@nizar-repo/ui/src/brand";
import Application from "Components/Application";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `Your application - ${APP_NAME}`,
  description: `The status of your application to run your practice on ${APP_NAME}.`,
};

/** Signed-in accounts only: the proxy sends anyone else to the login page. */
const ApplicationPage = () => (
  <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800 flex justify-center px-6 py-12">
    <div className="w-full max-w-lg">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Your application
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Dentists apply to run their practice on {APP_NAME}
        </p>
      </div>
      <Application />
    </div>
  </main>
);

export default ApplicationPage;
