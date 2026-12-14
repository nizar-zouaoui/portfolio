import type { Gallery } from "./types";
import ButtonLink from "../components/Button/ButtonLink";
import DashboardShell from "../components/DashboardShell";
import PageHeader from "../components/PageHeader";
import { sidebarGroups } from "../components/Sidebar";
import type { TopBarUser } from "../components/TopBar";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";
const noop = () => {};
const light = { value: "light" } as const;

const groups = (canManagePractice: boolean, isAdministrator: boolean) =>
  sidebarGroups({
    hrefs: {
      home: LINK,
      patients: LINK,
      acts: LINK,
      onlineBookings: LINK,
      calendar: LINK,
      practice: LINK,
      publicProfile: LINK,
      workingHours: LINK,
      bookingSettings: LINK,
      allPractices: LINK,
      applications: LINK,
    },
    canReadAppointments: true,
    canManagePractice,
    isAdministrator,
    waitingBookings: 3,
    current: "patients",
  });
const sidebar = (canManagePractice = true, isAdministrator = true) => ({
  groups: groups(canManagePractice, isAdministrator),
  homeHref: LINK,
  practice: { name: "Clinique Dentaire du Lac", place: "Tunis · Africa/Tunis" },
});

const amira: TopBarUser = {
  name: "Amira Ben Salah",
  email: "amira.bensalah@example.test",
  roleName: "Dentist",
  patientSiteHref: LINK,
  onSignOut: noop,
};
const topBar = {
  user: amira,
  breadcrumb: [{ label: "Clinic" }, { label: "Patients" }],
  homeHref: LINK,
  theme: light,
};

// The page: the PageHeader, then demo content (the previews' demo-block).
const page = (phone: boolean) => (
  <>
    <PageHeader
      icon="users"
      title="Patients"
      count="11 patients"
      phone={phone}
      actions={
        <ButtonLink href={LINK} icon="plus" size={phone ? "lg" : undefined}>
          Add patient
        </ButtonLink>
      }
    />
    <div className="demo-block">{phone ? "Search and list (page content)" : "Toolbar and table (page content)"}</div>
    <div className="demo-block demo-block--fill">Page content</div>
  </>
);

/** The phone previews give the shell the phone's height (a demo layout value). */
const phoneHeight = { height: "100%" } as const;

/** Why the account trigger differs from the preview wherever it has a role line. */
const TRIGGER_NAME =
  "The account trigger is named \"{name}, {role}\" (aria-label) so the name and the role line are read apart; the preview has no such attribute.";

export const gallery: Gallery = {
  root: "dn-dashboard-shell",
  items: [
    <DashboardShell form="desktop" sidebar={sidebar()} topBar={topBar}>
      {page(false)}
    </DashboardShell>,
    <DashboardShell form="desktop" sidebar={sidebar()} topBar={topBar} defaultCollapsed>
      {page(false)}
    </DashboardShell>,
    <DashboardShell form="desktop" sidebar={sidebar(false, false)} topBar={topBar} loading />,
    // Phone.
    <DashboardShell form="phone" sidebar={sidebar()} topBar={topBar} style={phoneHeight}>
      {page(true)}
    </DashboardShell>,
    <DashboardShell form="phone" sidebar={sidebar()} topBar={topBar} style={phoneHeight} defaultDrawerOpen>
      {page(true)}
    </DashboardShell>,
    // Dark theme.
    <DashboardShell form="desktop" sidebar={sidebar(false, true)} topBar={topBar}>
      {page(false)}
    </DashboardShell>,
  ],
  exceptions: [
    {
      index: 1,
      reason:
        "The preview's rail keeps the toggle's name \"Collapse the menu\"; the component names it \"Expand the menu\" while the sidebar is the rail, as the TopBar guideline says. " +
        TRIGGER_NAME,
      allow: [
        "div.dn-dashboard-shell > div.dn-dashboard-shell__body[0] > header.dn-top-bar[0] > button.dn-icon-button[0]: attribute",
        "div.dn-dashboard-shell > div.dn-dashboard-shell__body[0] > header.dn-top-bar[0] > div.dn-top-bar__end[0] > div.dn-account-anchor[0] > button.dn-account-trigger[0]: attribute aria-label=",
      ],
    },
    {
      index: 2,
      reason:
        "The preview's loader glyph carries class dn-brand__glyph; the Loader component (and its own preview) draws it without a class. " +
        TRIGGER_NAME,
      allow: [
        "div.dn-dashboard-shell > div.dn-dashboard-shell__body[0] > main.dn-dashboard-shell__main[0] > div.dn-loader[0] > span.dn-loader__ring[0] > span.dn-loader__mark[0] > svg.dn-brand__glyph[0]: class",
        "div.dn-dashboard-shell > div.dn-dashboard-shell__body[0] > header.dn-top-bar[0] > div.dn-top-bar__end[0] > div.dn-account-anchor[0] > button.dn-account-trigger[0]: attribute aria-label=",
      ],
    },
    {
      index: 0,
      reason: TRIGGER_NAME,
      allow: ["div.dn-dashboard-shell > div.dn-dashboard-shell__body[0] > header.dn-top-bar[0] > div.dn-top-bar__end[0] > div.dn-account-anchor[0] > button.dn-account-trigger[0]: attribute aria-label="],
    },
    {
      index: 5,
      reason: TRIGGER_NAME,
      allow: ["div.dn-dashboard-shell > div.dn-dashboard-shell__body[0] > header.dn-top-bar[0] > div.dn-top-bar__end[0] > div.dn-account-anchor[0] > button.dn-account-trigger[0]: attribute aria-label="],
    },
  ],
};
