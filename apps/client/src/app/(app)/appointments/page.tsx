import { APP_NAME } from "@nizar-repo/ui/src/brand";
import MyAppointments from "Components/MyAppointments";

import { Metadata } from "next";

export const metadata: Metadata = {
  title: `My appointments - ${APP_NAME}`,
  description: `The appointments you booked on ${APP_NAME}.`,
};

/** Signed-in accounts only: the proxy sends anyone else to the login page. */
const AppointmentsPage = () => <MyAppointments />;

export default AppointmentsPage;
