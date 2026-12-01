import { APP_NAME } from "@nizar-repo/ui/src/brand";
import MyAppointments from "Components/MyAppointments";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `My appointments - ${APP_NAME}`,
  description: `The appointments you booked on ${APP_NAME}.`,
};

/** Signed-in accounts only: the proxy sends anyone else to the login page. */
const AppointmentsPage = () => (
  <main className="min-h-screen bg-linear-to-br/srgb from-primary-50 to-secondary-50 dark:from-gray-900 dark:to-gray-800 flex justify-center px-6 py-12">
    <div className="content-reading space-y-8">
      <h1 className="page-title">My appointments</h1>
      <MyAppointments />
    </div>
  </main>
);

export default AppointmentsPage;
