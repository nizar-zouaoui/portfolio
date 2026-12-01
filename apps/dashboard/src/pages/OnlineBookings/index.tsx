import { RouteObject } from "react-router";

import { SectionIcon } from "components/Layout/sectionIcons";
import RequireAccess from "components/RequireAccess";

import { READ_APPOINTMENTS } from "helpers/clinicAccess";

import OnlineBookings from "./OnlineBookings";

/** /online-bookings: the practice's online bookings (READ on APPOINTMENTS). */
export const onlineBookingsRoutes: RouteObject[] = [
  {
    index: true,
    element: (
      <RequireAccess access={READ_APPOINTMENTS}>
        <OnlineBookings />
      </RequireAccess>
    ),
  },
];

/** Navigation entry, shown only to an account with READ on APPOINTMENTS. */
export const onlineBookingsLinks = [
  {
    main: true,
    pageName: "Online bookings",
    path: "/online-bookings",
    icon: <SectionIcon.onlineBookings />,
    requires: READ_APPOINTMENTS,
  },
] as const;
