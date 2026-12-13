"use client";

import React, { useEffect, useId, useRef, useState } from "react";

import Brand from "../Brand";
import Icon, { type IconName } from "../Icon";
import { AppLink } from "../links";
import { cx } from "../../utils/classNames";
import { useFocusTrap, useScrollLock } from "../../utils/overlay";

export type SidebarItem = {
  key: string;
  label: React.ReactNode;
  href: string;
  icon: IconName;
  /** The page you are on (or a page under it): `aria-current="page"`, the soft teal pill. */
  current?: boolean;
  /** The count pill (Online bookings: the bookings that wait); none at 0. */
  count?: number;
  /** A static state for previews (`is-hover`, `is-focus`, `is-pressed`). */
  className?: string;
  /** Rail: shows the name's tooltip without hover or focus (previews). */
  tooltipOpen?: boolean;
};

export type SidebarGroup = {
  key: string;
  title: React.ReactNode;
  items: readonly SidebarItem[];
};

export type SidebarHrefs = {
  home: string;
  patients: string;
  acts: string;
  onlineBookings: string;
  calendar: string;
  practice: string;
  publicProfile: string;
  workingHours: string;
  bookingSettings: string;
  allPractices: string;
  applications: string;
};

/**
 * The design's three groups and eleven items, in the code's order, for what
 * the account may see. A group with no item left is left out.
 */
export const sidebarGroups = ({
  hrefs,
  canReadAppointments,
  canManagePractice,
  isAdministrator,
  waitingBookings,
  current,
}: {
  hrefs: SidebarHrefs;
  /** Online bookings and Calendar (dentist, administrator). */
  canReadAppointments: boolean;
  /** The Practice group (dentist, administrator). */
  canManagePractice: boolean;
  /** The Administration group. */
  isAdministrator: boolean;
  /** The Online bookings count pill. */
  waitingBookings?: number;
  /** The key of the current item (`patients`, `onlineBookings`, ...). */
  current?: keyof SidebarHrefs;
}): SidebarGroup[] => {
  const item = (key: keyof SidebarHrefs, label: string, icon: IconName, count?: number): SidebarItem => ({
    key,
    label,
    href: hrefs[key],
    icon,
    current: key === current,
    count,
  });
  return [
    {
      key: "clinic",
      title: "Clinic",
      items: [
        item("home", "Home", "home"),
        item("patients", "Patients", "users"),
        item("acts", "Acts", "clipboard-list"),
        ...(canReadAppointments
          ? [item("onlineBookings", "Online bookings", "calendar-check", waitingBookings), item("calendar", "Calendar", "calendar")]
          : []),
      ],
    },
    {
      key: "practice",
      title: "Practice",
      items: canManagePractice
        ? [
            item("practice", "Practice", "office-building"),
            item("publicProfile", "Public profile", "user-circle"),
            item("workingHours", "Working hours", "clock"),
            item("bookingSettings", "Booking settings", "sliders"),
          ]
        : [],
    },
    {
      key: "administration",
      title: "Administration",
      items: isAdministrator
        ? [item("allPractices", "All practices", "buildings"), item("applications", "Applications", "id-card")]
        : [],
    },
  ].filter((group) => group.items.length > 0);
};

/** "3 new": the count pill's name. */
const defaultCountLabel = (count: number) => `${count} new`;

/** A sidebar item (`dn-sidebar__item`): the icon, the word (kept for screen readers in the rail), the count. */
export const SidebarLink = ({
  item,
  countLabel = defaultCountLabel,
  onPointer,
}: {
  item: SidebarItem;
  countLabel?: (count: number) => string;
  /** Hover and focus in or out (the rail's tooltip). */
  onPointer?: (inside: boolean) => void;
}) => (
  <AppLink
    href={item.href}
    className={cx("dn-sidebar__item", item.current && "is-current", item.className)}
    aria-current={item.current ? "page" : undefined}
    onMouseEnter={onPointer && (() => onPointer(true))}
    onMouseLeave={onPointer && (() => onPointer(false))}
    onFocus={onPointer && (() => onPointer(true))}
    onBlur={onPointer && (() => onPointer(false))}
  >
    <Icon name={item.icon} />
    <span className="dn-sidebar__label">{item.label}</span>
    {item.count !== undefined && item.count > 0 && (
      <span className="dn-sidebar__count" aria-label={countLabel(item.count)}>
        {item.count}
      </span>
    )}
  </AppLink>
);

/** A list of items (`dn-sidebar__list`). */
export const SidebarList = ({
  items,
  rail = false,
  countLabel,
  className,
  ...rest
}: Omit<React.HTMLAttributes<HTMLUListElement>, "children"> & {
  items: readonly SidebarItem[];
  /** Rail: each item's name shows in a tooltip on hover and focus. */
  rail?: boolean;
  countLabel?: (count: number) => string;
}) => {
  const [pointed, setPointed] = useState<string | null>(null);
  return (
    <ul className={cx("dn-sidebar__list", className)} {...rest}>
      {items.map((item) => {
        const tooltip = rail && (item.tooltipOpen || pointed === item.key);
        const link = (
          <SidebarLink
            item={item}
            countLabel={countLabel}
            onPointer={rail ? (inside) => setPointed(inside ? item.key : null) : undefined}
          />
        );
        return tooltip ? (
          <li key={item.key} className="dn-tooltip-anchor">
            {link}
            <span className="dn-tooltip dn-tooltip--right is-open" role="tooltip">
              {item.label}
            </span>
          </li>
        ) : (
          <li key={item.key}>{link}</li>
        );
      })}
    </ul>
  );
};

/** The practice block at the foot (`dn-sidebar__practice`): the practice name, its city and time zone. */
export const SidebarPractice = ({
  name,
  place,
  className,
  ...rest
}: Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  name: React.ReactNode;
  /** "Tunis · Africa/Tunis". */
  place?: React.ReactNode;
}) => (
  <div className={cx("dn-sidebar__practice", className)} {...rest}>
    <span className="dn-sidebar__practice-icon" aria-hidden="true">
      <Icon name="office-building" />
    </span>
    <div className="dn-sidebar__practice-text">
      <p className="dn-sidebar__practice-name">{name}</p>
      {place !== undefined && place !== null && <p className="dn-sidebar__practice-place">{place}</p>}
    </div>
  </div>
);

const Group = ({
  group,
  rail,
  countLabel,
}: {
  group: SidebarGroup;
  rail: boolean;
  countLabel?: (count: number) => string;
}) => {
  const titleId = useId();
  return (
    <div className="dn-sidebar__group">
      <p className="dn-sidebar__group-title" id={titleId}>
        {group.title}
      </p>
      <SidebarList items={group.items} rail={rail} countLabel={countLabel} aria-labelledby={titleId} />
    </div>
  );
};

export type SidebarProps = Omit<React.HTMLAttributes<HTMLElement>, "children"> & {
  /** The groups (`sidebarGroups(...)`); a group without items is left out. */
  groups: readonly SidebarGroup[];
  /** The 76px rail: icons only, names in tooltips. */
  rail?: boolean;
  /** The brand's link. */
  homeHref?: string;
  /** The practice block at the foot. */
  practice?: { name: React.ReactNode; place?: React.ReactNode };
  labels?: {
    /** The aside's name: "Clinic menu". */
    aside?: string;
    /** The nav's name: "Dashboard". */
    nav?: string;
    /** The brand's tag: "Dashboard". */
    tag?: React.ReactNode;
    /** The count pill's name: "3 new". */
    count?: (count: number) => string;
  };
};

/**
 * The dashboard's main navigation (`dn-sidebar`): the brand with the
 * "Dashboard" tag, the groups (Clinic, Practice, Administration) each a list
 * named by its title, the current page marked, the Online bookings count,
 * and the practice block. The rail keeps every word for screen readers and
 * shows it in a tooltip on hover and focus.
 */
const Sidebar = ({ groups, rail = false, homeHref = "/", practice, labels = {}, className, ...rest }: SidebarProps) => {
  const visible = groups.filter((group) => group.items.length > 0);
  return (
    <aside className={cx("dn-sidebar", rail && "dn-sidebar--rail", className)} aria-label={labels.aside ?? "Clinic menu"} {...rest}>
      <div className="dn-sidebar__brand">
        <Brand href={homeHref} size={rail ? "rail" : "sm"} tag={rail ? undefined : (labels.tag ?? "Dashboard")} />
      </div>
      <nav className="dn-sidebar__nav" aria-label={labels.nav ?? "Dashboard"}>
        {visible.map((group, index) => (
          <React.Fragment key={group.key}>
            {rail && index > 0 && <div className="dn-sidebar__rule" aria-hidden="true"></div>}
            <Group group={group} rail={rail} countLabel={labels.count} />
          </React.Fragment>
        ))}
      </nav>
      {practice && (
        <div className="dn-sidebar__foot">
          <SidebarPractice name={practice.name} place={practice.place} />
        </div>
      )}
    </aside>
  );
};

export type SidebarDrawerProps = {
  /** Shown only while open. */
  open: boolean;
  /** Escape, the scrim, the close button and a followed link call it. */
  onClose: () => void;
  /** The Sidebar (expanded form). */
  children: React.ReactNode;
  /** The close button's name. */
  closeLabel?: string;
  className?: string;
};

/**
 * The phone form (`dn-sidebar-drawer`): the expanded sidebar over the scrim
 * with a 44px close button beside it. It takes the focus and keeps it
 * inside, closes on Escape, on the scrim, on its close button and when a
 * link is followed (the shell also closes it on a route change), gives the
 * focus back to the menu button, and stops the page from scrolling.
 */
export const SidebarDrawer = ({ open, onClose, children, closeLabel = "Close the menu", className }: SidebarDrawerProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useFocusTrap(open, rootRef);
  useScrollLock(open);
  useEffect(() => {
    if (!open) return;
    const scrim = scrimRef.current;
    const panel = panelRef.current;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onFollow = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a[href]")) onClose();
    };
    document.addEventListener("keydown", onKey);
    scrim?.addEventListener("click", onClose);
    panel?.addEventListener("click", onFollow);
    return () => {
      document.removeEventListener("keydown", onKey);
      scrim?.removeEventListener("click", onClose);
      panel?.removeEventListener("click", onFollow);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div ref={rootRef} className={cx("dn-sidebar-drawer is-open", className)}>
      <div ref={scrimRef} className="dn-sidebar-drawer__scrim"></div>
      <div ref={panelRef} className="dn-sidebar-drawer__panel">
        {children}
      </div>
      <button type="button" className="dn-sidebar-drawer__close" aria-label={closeLabel} title={closeLabel} onClick={onClose}>
        <Icon name="x" />
      </button>
    </div>
  );
};

export default Sidebar;
