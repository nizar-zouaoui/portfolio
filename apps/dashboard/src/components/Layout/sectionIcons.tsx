import React from "react";

import { Icon, type IconName, type IconSize } from "@nizar-repo/ui";

/**
 * The icon of each part of the dashboard, with the meanings the brand book
 * fixes (`docs/design/brand.md`, Iconography): the sidebar item, the page
 * header and the forms of that part show the same icon of the set.
 */
export const SECTION_ICON_NAMES = {
  home: "home",
  patients: "users",
  acts: "clipboard-list",
  appointments: "calendar",
  onlineBookings: "calendar-check",
  calendar: "calendar",
  workingHours: "clock",
  bookingSettings: "sliders",
  practice: "office-building",
  practices: "buildings",
  applications: "id-card",
  publicProfile: "user-circle",
  about: "info",
} as const satisfies Record<string, IconName>;

export type SectionName = keyof typeof SECTION_ICON_NAMES;

type SectionIconProps = {
  className?: string;
  /** The old sizes (xs 12, sm 16, md 20, lg 24, xl 32), on the set's scale. The place it sits in (the page header's tile, an empty state) sizes it too. */
  size?: "xs" | "sm" | "md" | "lg" | "xl";
};

const SIZE: Record<NonNullable<SectionIconProps["size"]>, IconSize> = {
  xs: "xs",
  sm: "sm",
  md: "lg",
  lg: "2xl",
  xl: "3xl",
};

const sectionIcon = (name: IconName) => {
  const SectionIconOf: React.FC<SectionIconProps> = ({ className, size = "md" }) => (
    <Icon name={name} size={SIZE[size]} className={className} />
  );
  SectionIconOf.displayName = `SectionIcon(${name})`;
  return SectionIconOf;
};

/**
 * One icon component per part of the dashboard (`<SectionIcon.patients />`),
 * drawing the design's icon in `currentColor` (`dn-icon`).
 */
export const SectionIcon = Object.fromEntries(
  Object.entries(SECTION_ICON_NAMES).map(([section, name]) => [section, sectionIcon(name)]),
) as Record<SectionName, React.FC<SectionIconProps>>;
