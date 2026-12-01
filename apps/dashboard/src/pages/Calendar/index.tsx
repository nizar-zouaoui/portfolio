import { RouteObject } from "react-router";

import { SectionIcon } from "components/Layout/sectionIcons";
import RequireAccess from "components/RequireAccess";

import { READ_APPOINTMENTS } from "helpers/clinicAccess";

import Calendar from "./Calendar";

/** /calendar: the practice's appointments by day or week (READ on APPOINTMENTS). */
export const calendarRoutes: RouteObject[] = [
  {
    index: true,
    element: (
      <RequireAccess access={READ_APPOINTMENTS}>
        <Calendar />
      </RequireAccess>
    ),
  },
];

/** Navigation entry next to Online bookings, for the same accounts (READ on APPOINTMENTS). */
export const calendarLinks = [
  {
    main: true,
    pageName: "Calendar",
    path: "/calendar",
    icon: <SectionIcon.calendar />,
    requires: READ_APPOINTMENTS,
  },
] as const;
