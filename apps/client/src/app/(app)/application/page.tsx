import { APP_NAME } from "@nizar-repo/ui/src/brand";
import { PatientShellPage } from "@nizar-repo/ui/src/components/PatientShell";
import Application from "Components/Application";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `Your application - ${APP_NAME}`,
  description: `The status of your application to run your practice on ${APP_NAME}.`,
};

/** /application (flow f06). Signed-in accounts only: the proxy sends anyone else to the login page. */
const ApplicationPage = () => (
  <PatientShellPage width="form">
    <Application />
  </PatientShellPage>
);

export default ApplicationPage;
