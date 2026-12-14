"use client";

import React, { useCallback, useRef } from "react";

import Avatar from "../Avatar";
import Icon, { type IconName } from "../Icon";
import { AppLink } from "../links";
import { cx } from "../../utils/classNames";
import { useDismiss, useOpenState } from "../../utils/overlay";

/* ------------------------------------------------------------------ parts */

export type AccountTriggerProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** The account's name; "Account" until it is known. */
  name?: string;
  /** The second line (UserMenu): "Dentist", "Administrator". */
  roleName?: React.ReactNode;
  open?: boolean;
};

/**
 * The account pill (`dn-account-trigger`): a 34px avatar, the name (and the
 * role line in the dashboard), a chevron. A disclosure button. With a role
 * line, its name is "{name}, {role}" ("Amira Ben Salah, Dentist"): read from
 * the two lines alone, the name and the role would run together.
 */
export const AccountTrigger = React.forwardRef<HTMLButtonElement, AccountTriggerProps>(
  ({ name = "Account", roleName, open = false, className, type = "button", ...rest }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cx("dn-account-trigger", open && "is-open", className)}
      aria-haspopup="true"
      aria-expanded={open}
      aria-label={typeof roleName === "string" && roleName !== "" ? `${name}, ${roleName}` : undefined}
      {...rest}
    >
      <Avatar name={name} size="sm" />
      <span className="dn-account-trigger__text">
        <span className="dn-account-trigger__name">{name}</span>
        {roleName !== undefined && roleName !== null && <span className="dn-account-trigger__role">{roleName}</span>}
      </span>
      <span className="dn-account-trigger__chevron">
        <Icon name={open ? "chevron-up" : "chevron-down"} />
      </span>
    </button>
  ),
);
AccountTrigger.displayName = "AccountTrigger";

/** One row of an account menu: a link (`href`) or a button (`onClick`, Sign out). */
export type AccountMenuItem = {
  key: string;
  label: React.ReactNode;
  icon: IconName;
  href?: string;
  onClick?: () => void;
  /** The page you are on: `aria-current="page"`, bold, a dot. */
  current?: boolean;
  /** Leaves this app (Dashboard, Patient site): the outward arrow. */
  external?: boolean;
  /** A static state for previews (`is-hover`, `is-focus`). */
  className?: string;
};

/** A menu row (`dn-account-menu__row dn-focus-inset`). */
export const AccountMenuRow = ({
  item,
  onFollow,
}: {
  item: Omit<AccountMenuItem, "key">;
  /** Called after the row is used (closes the menu). */
  onFollow?: () => void;
}) => {
  const className = cx("dn-account-menu__row dn-focus-inset", item.className);
  const content = (
    <>
      <Icon name={item.icon} />
      <span>{item.label}</span>
      {item.external && (
        <span className="dn-account-menu__end">
          <Icon name="arrow-up-right" />
        </span>
      )}
      {item.current && <span className="dn-account-menu__dot" aria-hidden="true"></span>}
    </>
  );
  if (item.href !== undefined)
    return (
      <AppLink
        href={item.href}
        className={className}
        aria-current={item.current ? "page" : undefined}
        onClick={() => {
          item.onClick?.();
          onFollow?.();
        }}
      >
        {content}
      </AppLink>
    );
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        onFollow?.();
        item.onClick?.();
      }}
    >
      {content}
    </button>
  );
};

/** The list of rows (`dn-account-menu__list`). */
export const AccountMenuList = ({
  items,
  onFollow,
  children,
  className,
  ...rest
}: Omit<React.HTMLAttributes<HTMLUListElement>, "children"> & {
  items: readonly AccountMenuItem[];
  onFollow?: () => void;
  /** More list items after the rows (the Theme row of the UserMenu). */
  children?: React.ReactNode;
}) => (
  <ul className={cx("dn-account-menu__list", className)} {...rest}>
    {items.map(({ key, ...item }) => (
      <li key={key}>
        <AccountMenuRow item={item} onFollow={onFollow} />
      </li>
    ))}
    {children}
  </ul>
);

export const AccountMenuDivider = () => <div className="dn-account-menu__divider" role="separator"></div>;

export type AccountMenuPanelProps = {
  name: string;
  email?: React.ReactNode;
  /** Under the email (UserMenu's role chip). */
  headerExtra?: React.ReactNode;
  items: readonly AccountMenuItem[];
  /** After the rows, in the list (UserMenu's Theme row). */
  listExtra?: React.ReactNode;
  onSignOut: () => void;
  signOutLabel?: React.ReactNode;
  /** Closes the menu after a row is used. */
  onFollow?: () => void;
  /** The panel's name. */
  label?: string;
  className?: string;
};

/**
 * The account panel (`dn-account-menu`): the header with the avatar, name
 * and email, the rows, a divider and Sign out (a button).
 */
export const AccountMenuPanel = ({
  name,
  email,
  headerExtra,
  items,
  listExtra,
  onSignOut,
  signOutLabel = "Sign out",
  onFollow,
  label = "Account",
  className,
}: AccountMenuPanelProps) => (
  <div className={cx("dn-account-menu", className)} aria-label={label}>
    <div className="dn-account-menu__header">
      <Avatar name={name} size="lg" />
      <div className="dn-account-menu__who">
        <p className="dn-account-menu__name">{name}</p>
        {email !== undefined && email !== null && <p className="dn-account-menu__email">{email}</p>}
        {headerExtra}
      </div>
    </div>
    <AccountMenuDivider />
    <AccountMenuList items={items} onFollow={onFollow}>
      {listExtra}
    </AccountMenuList>
    <AccountMenuDivider />
    <AccountMenuRow item={{ label: signOutLabel, icon: "sign-out", onClick: onSignOut }} onFollow={onFollow} />
  </div>
);

/* ------------------------------------------------------------- the menu */

export type AccountMenuAnchorProps = {
  /** The trigger, given the open state, the toggle and its ref. */
  trigger: (props: {
    open: boolean;
    onClick: () => void;
    ref: React.Ref<HTMLButtonElement>;
  }) => React.ReactNode;
  /** The panel, given the function that closes the menu. */
  panel: (close: () => void) => React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/**
 * The anchor of a menu (`dn-account-anchor`): the trigger and the panel 16px
 * under it, shown with `is-open`. A disclosure: the trigger toggles it;
 * Escape (focus back on the trigger), a press outside and a followed row
 * close it.
 */
export const AccountMenuAnchor = ({
  trigger,
  panel,
  open: openProp,
  defaultOpen,
  onOpenChange,
  className,
}: AccountMenuAnchorProps) => {
  const [open, setOpen] = useOpenState({ open: openProp, defaultOpen, onOpenChange });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  useDismiss({ open, onClose: close, inside: rootRef, returnTo: triggerRef });
  return (
    <div ref={rootRef} className={cx("dn-account-anchor", open && "is-open", className)}>
      {trigger({ open, onClick: () => setOpen(!open), ref: triggerRef })}
      <div className="dn-account-anchor__panel">{panel(close)}</div>
    </div>
  );
};

/** The patient's rows, in the design's order. Give the hrefs; leave out a row with `undefined`. */
export const accountMenuItems = ({
  findDentist,
  myAppointments,
  profile,
  application,
  dashboard,
  current,
}: {
  findDentist: string;
  myAppointments: string;
  profile: string;
  /** Only for an applicant without dashboard access who has sent an application. */
  application?: string;
  /** Only for a role that opens the dashboard. */
  dashboard?: string;
  /** The key of the current page: "findDentist", "myAppointments", "profile", "application". */
  current?: string;
}): AccountMenuItem[] => {
  const list: (AccountMenuItem | null)[] = [
      { key: "findDentist", label: "Find a dentist", icon: "search", href: findDentist },
      { key: "myAppointments", label: "My appointments", icon: "calendar-check", href: myAppointments },
      { key: "profile", label: "Profile", icon: "user-circle", href: profile },
      application !== undefined
        ? { key: "application", label: "My application", icon: "id-card", href: application }
        : null,
      dashboard !== undefined
        ? { key: "dashboard", label: "Dashboard", icon: "home", href: dashboard, external: true }
        : null,
  ];
  return list
    .filter((item): item is AccountMenuItem => item !== null)
    .map((item) => (item.key === current ? { ...item, current: true } : item));
};

export type AccountMenuProps = {
  /** The account's name; "Account" until it is known. */
  name?: string;
  email?: React.ReactNode;
  /** The rows: `accountMenuItems(...)` gives the design's. */
  items: readonly AccountMenuItem[];
  onSignOut: () => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** A static state for previews on the trigger (`is-hover`, `is-focus`). */
  triggerClassName?: string;
  className?: string;
};

/**
 * The patient site's account menu: the trigger pill and the panel under it
 * (Find a dentist, My appointments, Profile, My application or Dashboard,
 * Sign out).
 */
const AccountMenu = ({
  name = "Account",
  email,
  items,
  onSignOut,
  open,
  defaultOpen,
  onOpenChange,
  triggerClassName,
  className,
}: AccountMenuProps) => (
  <AccountMenuAnchor
    open={open}
    defaultOpen={defaultOpen}
    onOpenChange={onOpenChange}
    className={className}
    trigger={({ open: isOpen, onClick, ref }) => (
      <AccountTrigger ref={ref} name={name} open={isOpen} onClick={onClick} className={triggerClassName} />
    )}
    panel={(close) => (
      <AccountMenuPanel name={name} email={email} items={items} onSignOut={onSignOut} onFollow={close} />
    )}
  />
);

export default AccountMenu;
