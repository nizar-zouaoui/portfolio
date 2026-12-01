import { RouteObject } from "react-router";

import { SectionIcon } from "components/Layout/sectionIcons";
import RequireAccess from "components/RequireAccess";

import { READ_OWN_PRACTICE } from "helpers/clinicAccess";

import PublicProfile from "./PublicProfile";

/** /public-profile: the doctor's own public profile (READ on PRACTICES). */
export const publicProfileRoutes: RouteObject[] = [
  {
    index: true,
    element: (
      <RequireAccess access={READ_OWN_PRACTICE}>
        <PublicProfile />
      </RequireAccess>
    ),
  },
];

/** Navigation entry, shown only to an account with READ on PRACTICES. */
export const publicProfileLinks = [
  {
    main: true,
    pageName: "Public profile",
    path: "/public-profile",
    icon: <SectionIcon.publicProfile />,
    requires: READ_OWN_PRACTICE,
  },
] as const;
