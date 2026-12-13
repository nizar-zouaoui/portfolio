import type { BreadcrumbItem, IconName, SidebarGroup } from "@nizar-repo/ui";
import { authLinks } from "Wrappers/AuthRoutes";
import { privateLinks } from "Wrappers/PrivateRoutes";
import { homeLinks, publicLinks } from "Wrappers/PublicRoutes";

import { Access } from "helpers/clinicAccess";

import { SECTION_ICON_NAMES } from "./sectionIcons";

const filteredLinks = [...homeLinks, ...privateLinks].filter(
  ({ main }) => main === true
);
export const sideBarLinks = [...filteredLinks];
export const links = [...publicLinks, ...privateLinks, ...authLinks] as const;

/**
 * The sidebar entries the account may open: entries without `requires` for
 * everyone, the others only when `can(requires)`.
 */
export const visibleSideBarLinks = (can: (access: Access) => boolean) =>
  sideBarLinks.filter((link) => !("requires" in link) || can(link.requires));

type GroupKey = "clinic" | "practice" | "administration";

/** The sidebar's three groups, in the design's order (AGENTS.md, brand.md). */
export const SIDEBAR_GROUPS: readonly { key: GroupKey; title: string }[] = [
  { key: "clinic", title: "Clinic" },
  { key: "practice", title: "Practice" },
  { key: "administration", title: "Administration" },
];

/**
 * Every section of the sidebar, by path, in the design's order within its
 * group: the page files say which entries exist and who may open them
 * (`requires`); this table only places them. The Administration items are
 * the ones only an administrator's rights open (READ_ALL on PRACTICES and
 * on DOCTOR_APPLICATIONS).
 */
export const SECTIONS = [
  { key: "home", path: "/", label: "Home", group: "clinic", icon: SECTION_ICON_NAMES.home },
  { key: "patients", path: "/patients", label: "Patients", group: "clinic", icon: SECTION_ICON_NAMES.patients },
  { key: "acts", path: "/acts", label: "Acts", group: "clinic", icon: SECTION_ICON_NAMES.acts },
  { key: "onlineBookings", path: "/online-bookings", label: "Online bookings", group: "clinic", icon: SECTION_ICON_NAMES.onlineBookings },
  { key: "calendar", path: "/calendar", label: "Calendar", group: "clinic", icon: SECTION_ICON_NAMES.calendar },
  { key: "practice", path: "/practice", label: "Practice", group: "practice", icon: SECTION_ICON_NAMES.practice },
  { key: "publicProfile", path: "/public-profile", label: "Public profile", group: "practice", icon: SECTION_ICON_NAMES.publicProfile },
  { key: "workingHours", path: "/working-hours", label: "Working hours", group: "practice", icon: SECTION_ICON_NAMES.workingHours },
  { key: "bookingSettings", path: "/booking-settings", label: "Booking settings", group: "practice", icon: SECTION_ICON_NAMES.bookingSettings },
  { key: "allPractices", path: "/practices", label: "All practices", group: "administration", icon: SECTION_ICON_NAMES.practices },
  { key: "applications", path: "/applications", label: "Applications", group: "administration", icon: SECTION_ICON_NAMES.applications },
] as const satisfies readonly {
  key: string;
  path: string;
  label: string;
  group: GroupKey;
  icon: IconName;
}[];

export type Section = (typeof SECTIONS)[number];

/** The section a path is in: "/patients/add" is in Patients, "/" is Home. */
export const sectionOf = (pathname: string): Section | undefined => {
  const first = pathname.split("/").filter(Boolean)[0];
  if (first === undefined) return SECTIONS[0];
  return SECTIONS.find((section) => section.path === `/${first}`);
};

/**
 * The sidebar's groups for an account: each entry the account may open
 * (`visibleSideBarLinks`) in its group and place, the section of the
 * current path marked, the Online bookings count; a group left without an
 * entry is left out.
 */
export const sidebarGroupsFor = (
  can: (access: Access) => boolean,
  { pathname, waitingBookings }: { pathname: string; waitingBookings?: number }
): SidebarGroup[] => {
  const visible = new Set<string>(visibleSideBarLinks(can).map((link) => link.path));
  const current = sectionOf(pathname)?.key;
  return SIDEBAR_GROUPS.map((group) => ({
    key: group.key,
    title: group.title,
    items: SECTIONS.filter((section) => section.group === group.key && visible.has(section.path)).map(
      (section) => ({
        key: section.key,
        label: section.label,
        href: section.path,
        icon: section.icon,
        current: section.key === current,
        count: section.key === "onlineBookings" ? waitingBookings : undefined,
      })
    ),
  })).filter((group) => group.items.length > 0);
};

const groupTitle = (section: Section) =>
  SIDEBAR_GROUPS.find((group) => group.key === section.group)?.title ?? "";

/** The record a deeper page names itself by, until it says so ("Leila Trabelsi"). */
const RECORD_FALLBACK = "Appointments";

/** Deeper pages: the path pattern and the trail after the group and the section. */
const DEEPER: readonly {
  pattern: RegExp;
  trail: (match: RegExpMatchArray, record: string) => BreadcrumbItem[];
}[] = [
  { pattern: /^\/patients\/add\/?$/, trail: () => [{ label: "Add patient" }] },
  { pattern: /^\/patients\/edit\/[^/]+\/?$/, trail: () => [{ label: "Edit patient" }] },
  {
    pattern: /^\/patients\/([^/]+)\/medical-histories\/?$/,
    trail: (_match, record) => [{ label: record }],
  },
  {
    pattern: /^\/patients\/([^/]+)\/medical-histories\/[^/]+\/appointments\/(add|edit\/[^/]+)\/?$/,
    trail: (match, record) => [
      { label: record, href: `/patients/${match[1]}/medical-histories` },
      { label: match[2] === "add" ? "New appointment" : "Edit appointment" },
    ],
  },
  { pattern: /^\/acts\/add\/?$/, trail: () => [{ label: "Add act" }] },
  { pattern: /^\/acts\/edit\/[^/]+\/?$/, trail: () => [{ label: "Edit act" }] },
  { pattern: /^\/applications\/[^/]+\/?$/, trail: () => [{ label: "Application" }] },
];

/**
 * The breadcrumb of a path: the group and the page ("Clinic > Patients"),
 * and on a deeper page the page as a link and the record or action
 * ("Clinic > Patients > Leila Trabelsi > New appointment"). `record` is the
 * name a page gives itself (`usePageCrumb`). A path outside the sidebar's
 * sections has none.
 */
export const breadcrumbFor = (pathname: string, record?: string): BreadcrumbItem[] => {
  const section = sectionOf(pathname);
  if (!section) return [];
  const group = { label: groupTitle(section) };
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === section.path) return [group, { label: section.label }];
  for (const deeper of DEEPER) {
    const match = path.match(deeper.pattern);
    if (match)
      return [group, { label: section.label, href: section.path }, ...deeper.trail(match, record || RECORD_FALLBACK)];
  }
  return [group, { label: section.label, href: section.path }];
};
