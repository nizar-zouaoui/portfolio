import { Navigate, RouteObject } from "react-router";

import actsRoutes, { actsLinks } from "pages/Acts";
import {
  availabilityLinks,
  bookingSettingsRoutes,
  workingHoursRoutes,
} from "pages/Availability";
import { calendarLinks, calendarRoutes } from "pages/Calendar";
import { applicationLinks, applicationsRoutes } from "pages/DoctorApplications";
import { publicProfileLinks, publicProfileRoutes } from "pages/DoctorProfile";
import { onlineBookingsLinks, onlineBookingsRoutes } from "pages/OnlineBookings";
import patientRoutes, { patientsLinks } from "pages/Patients";
import {
  myPracticeRoutes,
  practiceLinks,
  practicesRoutes,
} from "pages/Practices";

import NoPractice from "components/NoPractice";

/**
 * The clinical pages (patients, their medical histories and appointments,
 * acts). Their data belongs to a practice, and the APIs answer 403 "No
 * practice" to a token without one: such an account gets the No practice
 * notice on every clinical path instead (no loader runs, nothing is asked).
 */
const clinicalRoutes = (hasPractice: boolean): RouteObject[] =>
  hasPractice
    ? [
        { path: "/patients", children: patientRoutes },
        { path: "/acts", children: actsRoutes },
        { path: "/online-bookings", children: onlineBookingsRoutes },
        { path: "/calendar", children: calendarRoutes },
      ]
    : [
        { path: "/patients/*", element: <NoPractice /> },
        { path: "/acts/*", element: <NoPractice /> },
        { path: "/online-bookings/*", element: <NoPractice /> },
        { path: "/calendar/*", element: <NoPractice /> },
      ];

/** The pages of an account with clinic access. */
export const getPrivateRoutes = ({
  hasPractice,
}: {
  hasPractice: boolean;
}): RouteObject[] => [
  ...clinicalRoutes(hasPractice),
  {
    path: "/practice",
    children: myPracticeRoutes,
  },
  {
    path: "/public-profile",
    children: publicProfileRoutes,
  },
  {
    path: "/working-hours",
    children: workingHoursRoutes,
  },
  {
    path: "/booking-settings",
    children: bookingSettingsRoutes,
  },
  {
    path: "/practices",
    children: practicesRoutes,
  },
  {
    path: "/applications",
    children: applicationsRoutes,
  },
  {
    path: "*",
    element: <Navigate to="/" />, // Redirect to login if route doesn't match
  },
];

export const privateLinks = [
  ...patientsLinks,
  ...actsLinks,
  ...onlineBookingsLinks,
  ...calendarLinks,
  ...practiceLinks,
  ...publicProfileLinks,
  ...availabilityLinks,
  ...applicationLinks,
] as const;
