import React from "react";

import Icon, { type IconName, type IconSize } from "../Icon";

/**
 * The icons of the first version, kept so that their importers keep working.
 * Each one that has a counterpart in the design system's set draws the new
 * icon (the `Icon` component, `dn-icon` classes); the few that have none keep
 * their old drawing. New code uses `<Icon name="..." />` directly.
 *
 * @deprecated Use `Icon` with the name of an icon of the set.
 */
export interface IconProps {
  className?: string;
  /** Old sizes: xs 12, sm 16, md 20 (default), lg 24, xl 32 px. */
  size?: "xs" | "sm" | "md" | "lg" | "xl";
}

/** The old sizes on the set's size scale (the nearest step). */
const SIZE: Record<NonNullable<IconProps["size"]>, IconSize> = {
  xs: "xs",
  sm: "sm",
  md: "lg",
  lg: "2xl",
  xl: "3xl",
};

/** An old icon that now draws an icon of the set. */
const pointed = (name: IconName, extra: { spin?: boolean } = {}) => {
  const Pointed: React.FC<IconProps> = ({ className, size = "md" }) => (
    <Icon name={name} size={SIZE[size]} className={className} spin={extra.spin} />
  );
  Pointed.displayName = `Icons(${name})`;
  return Pointed;
};

// ---------- The old drawings that have no counterpart in the set ----------

const sizeClasses = {
  xs: "w-3 h-3",
  sm: "w-4 h-4",
  md: "w-5 h-5",
  lg: "w-6 h-6",
  xl: "w-8 h-8",
};

/** An old outline icon (24 px grid, 2 px stroke) from its path data. */
const outline = (...paths: string[]): React.FC<IconProps> => {
  const OutlineIcon: React.FC<IconProps> = ({ className = "", size = "md" }) => (
    <svg
      className={`${sizeClasses[size]} ${className}`.trim()}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((d) => (
        <path key={d} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
      ))}
    </svg>
  );
  return OutlineIcon;
};

export const SaveIcon = outline(
  "M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4",
);
export const FilterIcon = outline(
  "M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z",
);
export const CogIcon = outline(
  "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z",
  "M15 12a3 3 0 11-6 0 3 3 0 016 0z",
);
export const HeartIcon = outline(
  "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z",
);
export const ClipboardIcon = outline(
  "M9 5H7a2 2 0 00-2 2v11a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2",
);
export const DocumentIcon = outline(
  "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
);
export const FolderIcon = outline(
  "M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z",
);
export const InboxIcon = outline(
  "M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4",
);
export const UserPlusIcon = outline(
  "M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z",
);

// ---------- Every old name, on the set where it can be ----------

export const Icons = {
  // User & Account
  User: pointed("user"),
  Users: pointed("users"),
  UserCircle: pointed("user-circle"),
  UserPlus: UserPlusIcon,
  Identification: pointed("id-card"),
  OfficeBuilding: pointed("office-building"),

  // Navigation
  Home: pointed("home"),
  Menu: pointed("menu"),
  Close: pointed("x"),

  // Actions
  Plus: pointed("plus"),
  Edit: pointed("edit"),
  Delete: pointed("trash"),
  Save: SaveIcon,

  // Status
  Check: pointed("check"),
  CheckCircle: pointed("check-circle"),
  ExclamationTriangle: pointed("alert"),
  XCircle: pointed("x-circle"),
  InformationCircle: pointed("info"),

  // Form
  Eye: pointed("eye"),
  EyeSlash: pointed("eye-off"),
  Search: pointed("search"),

  // Communication
  Mail: pointed("mail"),
  Phone: pointed("phone"),

  // Date & Time
  Calendar: pointed("calendar"),
  CalendarCheck: pointed("calendar-check"),
  Clock: pointed("clock"),

  // Loading & State
  LoadingSpinner: pointed("spinner", { spin: true }),
  Inbox: InboxIcon,

  // Table & List
  Sort: pointed("arrows-up-down"),
  Filter: FilterIcon,

  // Arrows (the old up and down arrows were chevrons)
  ChevronLeft: pointed("chevron-left"),
  ChevronRight: pointed("chevron-right"),
  ChevronUp: pointed("chevron-up"),
  ChevronDown: pointed("chevron-down"),
  ArrowUp: pointed("chevron-up"),
  ArrowDown: pointed("chevron-down"),

  // Settings
  Cog: CogIcon,
  Adjustments: pointed("sliders"),

  // Medical
  Heart: HeartIcon,
  Clipboard: ClipboardIcon,
  ClipboardList: pointed("clipboard-list"),

  // Document
  Document: DocumentIcon,
  Folder: FolderIcon,

  // Theme
  Sun: pointed("sun"),
  Moon: pointed("moon"),
  ComputerDesktop: pointed("monitor"),
};

export default Icons;
