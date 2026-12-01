import { RouteObject } from "react-router";

import { SectionIcon } from "components/Layout/sectionIcons";
import RequireAccess from "components/RequireAccess";

import { READ_ALL_APPLICATIONS } from "helpers/clinicAccess";

import ApplicationDetail from "./ApplicationDetail";
import ApplicationsList from "./ApplicationsList";

/** /applications: doctor applications, for an administrator (READ_ALL on DOCTOR_APPLICATIONS). */
export const applicationsRoutes: RouteObject[] = [
  {
    index: true,
    element: (
      <RequireAccess access={READ_ALL_APPLICATIONS}>
        <ApplicationsList />
      </RequireAccess>
    ),
  },
  {
    path: ":id",
    element: (
      <RequireAccess access={READ_ALL_APPLICATIONS}>
        <ApplicationDetail />
      </RequireAccess>
    ),
  },
];

/** Navigation entry, shown only to an account with READ_ALL on DOCTOR_APPLICATIONS. */
export const applicationLinks = [
  {
    main: true,
    pageName: "Applications",
    path: "/applications",
    icon: <SectionIcon.applications />,
    requires: READ_ALL_APPLICATIONS,
  },
] as const;
