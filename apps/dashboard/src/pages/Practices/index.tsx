import { FaClinicMedical, FaHospital } from "react-icons/fa";
import { RouteObject } from "react-router";

import RequireAccess from "components/RequireAccess";

import { READ_ALL_PRACTICES, READ_OWN_PRACTICE } from "helpers/clinicAccess";

import MyPractice from "./MyPractice";
import PracticesList from "./PracticesList";

/** /practice: the member's own practice (READ on PRACTICES). */
export const myPracticeRoutes: RouteObject[] = [
  {
    index: true,
    element: (
      <RequireAccess access={READ_OWN_PRACTICE}>
        <MyPractice />
      </RequireAccess>
    ),
  },
];

/** /practices: every practice, for an administrator (READ_ALL on PRACTICES). */
export const practicesRoutes: RouteObject[] = [
  {
    index: true,
    element: (
      <RequireAccess access={READ_ALL_PRACTICES}>
        <PracticesList />
      </RequireAccess>
    ),
  },
];

/** Navigation entries, each shown only to an account with `requires`. */
export const practiceLinks = [
  {
    main: true,
    pageName: "Practice",
    path: "/practice",
    icon: <FaClinicMedical />,
    requires: READ_OWN_PRACTICE,
  },
  {
    main: true,
    // "All practices", not "Practices": next to the member's own "Practice"
    // entry the two read alike.
    pageName: "All practices",
    path: "/practices",
    icon: <FaHospital />,
    requires: READ_ALL_PRACTICES,
  },
] as const;
