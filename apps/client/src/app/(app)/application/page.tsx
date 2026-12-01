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
    <div className="content-form">
      <div className="mb-8">
        <h1 className="page-title mb-2">
          Your application
        </h1>
        <p className="page-description">
          Dentists apply to run their practice on {APP_NAME}
        </p>
      </div>
      <Application />
    </div>
  </main>
);

export default ApplicationPage;
