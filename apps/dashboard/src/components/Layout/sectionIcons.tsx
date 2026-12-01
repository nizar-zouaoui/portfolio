import { Icons } from "@nizar-repo/ui";

/**
 * One outline icon per part of the dashboard, from the shared icon set: the
 * sidebar entry, the page header and the forms of that part show the same
 * glyph, at the size of the place they sit in (the sidebar and the page
 * header size them).
 */
export const SectionIcon = {
  home: Icons.Home,
  patients: Icons.Users,
  acts: Icons.ClipboardList,
  appointments: Icons.Calendar,
  onlineBookings: Icons.CalendarCheck,
  calendar: Icons.Calendar,
  workingHours: Icons.Clock,
  bookingSettings: Icons.Adjustments,
  practice: Icons.OfficeBuilding,
  practices: Icons.OfficeBuilding,
  applications: Icons.Identification,
  publicProfile: Icons.UserCircle,
  about: Icons.InformationCircle,
} as const;
