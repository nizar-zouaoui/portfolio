import type { FooterColumn } from "@nizar-repo/ui";

import { loginHref } from "helpers/returnPath";

/** The site's entry pages. */
export const SITE_PATHS = {
  home: "/",
  findDentist: "/doctors",
  aboutUs: "/about-us",
  myAppointments: "/appointments",
  profile: "/profile",
  application: "/application",
  signIn: "/login",
  signUp: "/sign-up",
  dashboard: "/dashboard",
} as const;

/**
 * The key of the page the visitor is on, as the bar's links
 * (`navBarLinks`) and the account rows (`accountMenuItems`) name it, or
 * undefined. A dentist's page counts as Find a dentist.
 */
export const currentPage = (pathname: string | null): string | undefined => {
  if (!pathname) return undefined;
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === SITE_PATHS.home) return "home";
  if (path === SITE_PATHS.aboutUs) return "aboutUs";
  if (path === SITE_PATHS.findDentist || path.startsWith(`${SITE_PATHS.findDentist}/`)) return "findDentist";
  if (path === SITE_PATHS.myAppointments) return "myAppointments";
  if (path === SITE_PATHS.profile) return "profile";
  if (path === SITE_PATHS.application) return "application";
  return undefined;
};

/**
 * Who is looking, for the footer: signed out; signed in but the role not
 * known yet; a patient (no application, no dashboard); an applicant (an
 * application, no dashboard yet); a dentist or an administrator (the
 * dashboard opens).
 */
export type FooterAudience = "signed-out" | "unknown" | "patient" | "applicant" | "dentist";

/**
 * The footer's columns (proposal P49). Signed out: the design system's
 * three. Signed in: no "Sign in"; the dentists' link follows the account
 * ("Apply as a dentist", "My application", "Go to the dashboard"), and is
 * left out while the role is being asked; "My appointments" leads to the
 * page itself (signed out, to sign in first).
 */
export const siteFooterColumns = (audience: FooterAudience): FooterColumn[] => {
  const signedIn = audience !== "signed-out";
  const dentists =
    audience === "signed-out"
      ? [
          { label: "Sign up as a dentist", href: SITE_PATHS.signUp },
          { label: "Go to the dashboard", href: SITE_PATHS.dashboard },
        ]
      : audience === "dentist"
        ? [{ label: "Go to the dashboard", href: SITE_PATHS.dashboard }]
        : audience === "applicant"
          ? [{ label: "My application", href: SITE_PATHS.application }]
          : audience === "patient"
            ? [{ label: "Apply as a dentist", href: SITE_PATHS.application }]
            : [];
  const columns: FooterColumn[] = [
    {
      title: "For patients",
      links: [
        { label: "Find a dentist", href: SITE_PATHS.findDentist },
        {
          label: "My appointments",
          href: signedIn ? SITE_PATHS.myAppointments : loginHref(SITE_PATHS.myAppointments),
        },
      ],
    },
    { title: "For dentists", links: dentists },
    {
      title: "Dentini",
      links: signedIn
        ? [{ label: "About us", href: SITE_PATHS.aboutUs }]
        : [
            { label: "About us", href: SITE_PATHS.aboutUs },
            { label: "Sign in", href: SITE_PATHS.signIn },
          ],
    },
  ];
  return columns.filter((column) => column.links.length > 0);
};
