import type { Gallery } from "./types";
import Sidebar, {
  SidebarDrawer,
  type SidebarGroup,
  sidebarGroups,
  type SidebarItem,
  SidebarList,
  SidebarPractice,
} from "../components/Sidebar";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";
const noop = () => {};

const groups = sidebarGroups({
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
  canManagePractice: true,
  isAdministrator: true,
  waitingBookings: 3,
  current: "patients",
});

/** Calendar hovered (and, in the rail, its tooltip shown). */
const calendarHovered = (rail: boolean): SidebarGroup[] =>
  groups.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      item.key === "calendar" ? { ...item, className: "is-hover", tooltipOpen: rail } : item,
    ),
  }));

const practice = { name: "Clinique Dentaire du Lac", place: "Tunis · Africa/Tunis" };
const expanded = <Sidebar groups={calendarHovered(false)} homeHref={LINK} practice={practice} />;
const rail = <Sidebar groups={calendarHovered(true)} homeHref={LINK} practice={practice} rail />;

/** The previews' demo lists carry an inline reset (a demo layout helper). */
const demoList = { margin: 0, padding: 0, listStyle: "none" } as const;
const item = (overrides: Partial<SidebarItem>): SidebarItem => ({
  key: "patients",
  label: "Patients",
  href: LINK,
  icon: "users",
  ...overrides,
});
const bookings = (count: number, current?: boolean) =>
  item({ key: "onlineBookings", label: "Online bookings", icon: "calendar-check", count, current });
const one = (single: SidebarItem) => <SidebarList items={[single]} style={demoList} />;

export const gallery: Gallery = {
  root: ["dn-sidebar", "dn-sidebar-drawer", "dn-sidebar__list", "dn-sidebar__practice"],
  items: [
    expanded,
    rail,
    <SidebarDrawer open onClose={noop}>
      <Sidebar groups={groups} homeHref={LINK} practice={practice} />
    </SidebarDrawer>,
    // Item states.
    one(item({})),
    one(item({ className: "is-hover" })),
    one(item({ className: "is-focus" })),
    one(item({ current: true })),
    one(bookings(3)),
    one(bookings(12, true)),
    // Practice block.
    <SidebarPractice {...practice} />,
    // Dark theme.
    expanded,
    rail,
  ],
};
