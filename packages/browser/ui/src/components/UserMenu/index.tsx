import React from "react";

import {
  AccountMenuAnchor,
  type AccountMenuItem,
  AccountMenuPanel,
  AccountTrigger,
} from "../AccountMenu";
import Icon from "../Icon";
import { ThemeRow, type ThemeSwitchProps } from "../ThemeSwitch";
import { cx } from "../../utils/classNames";

export type UserMenuPanelProps = {
  name: string;
  email?: React.ReactNode;
  /** "Dentist", "Administrator": the chip under the email. */
  roleName?: React.ReactNode;
  /** The patient site's address: the "Patient site" row (it leaves the dashboard). */
  patientSiteHref: string;
  onSignOut: () => void;
  /** The Theme row's switch (by default it sets the DarkModeProvider's theme). */
  theme?: Pick<ThemeSwitchProps, "value" | "onChange">;
  /** Closes the menu after a row is used. */
  onFollow?: () => void;
  /** More rows after "Patient site" (none in the design). */
  items?: readonly AccountMenuItem[];
  labels?: { patientSite?: React.ReactNode; theme?: React.ReactNode; signOut?: React.ReactNode };
  className?: string;
};

/**
 * The dashboard's account panel (`dn-account-menu dn-user-menu`): the
 * header with the role chip, "Patient site", the Theme row, Sign out.
 */
export const UserMenuPanel = ({
  name,
  email,
  roleName,
  patientSiteHref,
  onSignOut,
  theme,
  onFollow,
  items = [],
  labels = {},
  className,
}: UserMenuPanelProps) => (
  <AccountMenuPanel
    className={cx("dn-user-menu", className)}
    name={name}
    email={email}
    headerExtra={
      roleName !== undefined && roleName !== null ? (
        <span className="dn-user-menu__role">
          <Icon name="user" />
          {roleName}
        </span>
      ) : null
    }
    items={[
      {
        key: "patientSite",
        label: labels.patientSite ?? "Patient site",
        icon: "home",
        href: patientSiteHref,
        external: true,
      },
      ...items,
    ]}
    listExtra={
      <li>
        <ThemeRow size="sm" nameBy="label" rowLabel={labels.theme ?? "Theme"} {...theme} />
      </li>
    }
    onSignOut={onSignOut}
    signOutLabel={labels.signOut ?? "Sign out"}
    onFollow={onFollow}
  />
);

export type UserMenuProps = Omit<UserMenuPanelProps, "onFollow" | "className"> & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** A static state for previews on the trigger (`is-hover`, `is-focus`). */
  triggerClassName?: string;
  className?: string;
};

/**
 * The dashboard's user menu (at the right of the TopBar): the trigger with
 * the name and the role, and the panel under it. Escape, a press outside
 * and a followed row close it; Escape puts the focus back on the trigger.
 */
const UserMenu = ({
  open,
  defaultOpen,
  onOpenChange,
  triggerClassName,
  className,
  ...panel
}: UserMenuProps) => (
  <AccountMenuAnchor
    open={open}
    defaultOpen={defaultOpen}
    onOpenChange={onOpenChange}
    className={className}
    trigger={({ open: isOpen, onClick, ref }) => (
      <AccountTrigger
        ref={ref}
        name={panel.name}
        roleName={panel.roleName}
        open={isOpen}
        onClick={onClick}
        className={triggerClassName}
      />
    )}
    panel={(close) => <UserMenuPanel {...panel} onFollow={close} />}
  />
);

export default UserMenu;
