import { RouteObject } from "react-router";

import { SectionIcon } from "components/Layout/sectionIcons";
import RequireAccess from "components/RequireAccess";

import { READ_AVAILABILITY } from "helpers/clinicAccess";

import BookingSettings from "./BookingSettings";
import WorkingHours from "./WorkingHours";

/** /working-hours: the caller's week and closed days (READ on AVAILABILITY). */
export const workingHoursRoutes: RouteObject[] = [
  {
    index: true,
    element: (
      <RequireAccess access={READ_AVAILABILITY}>
        <WorkingHours />
      </RequireAccess>
    ),
  },
];

/** /booking-settings: the practice's booking settings (READ on AVAILABILITY). */
export const bookingSettingsRoutes: RouteObject[] = [
  {
    index: true,
    element: (
      <RequireAccess access={READ_AVAILABILITY}>
        <BookingSettings />
      </RequireAccess>
    ),
  },
];

/** Navigation entries, shown only to an account with READ on AVAILABILITY. */
export const availabilityLinks = [
  {
    main: true,
    pageName: "Working hours",
    path: "/working-hours",
    icon: <SectionIcon.workingHours />,
    requires: READ_AVAILABILITY,
  },
  {
    main: true,
    pageName: "Booking settings",
    path: "/booking-settings",
    icon: <SectionIcon.bookingSettings />,
    requires: READ_AVAILABILITY,
  },
] as const;
