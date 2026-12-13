"use client";

import React, { useCallback, useRef } from "react";

import Avatar from "../Avatar";
import Brand from "../Brand";
import Breadcrumb, { type BreadcrumbItem } from "../Breadcrumb";
import ButtonLink from "../Button/ButtonLink";
import IconButton from "../IconButton";
import { useLinkComponent } from "../links";
import ThemeSwitch, { type ThemeSwitchProps } from "../ThemeSwitch";
import UserMenu, { UserMenuPanel, type UserMenuPanelProps } from "../UserMenu";
import { cx } from "../../utils/classNames";
import { useDismiss, useOpenState } from "../../utils/overlay";

export type TopBarUser = Omit<UserMenuPanelProps, "onFollow" | "className" | "theme">;

export type TopBarLabels = {
  collapseMenu: string;
  expandMenu: string;
  openMenu: string;
  /** The phone avatar button's name: "Account: Amira Ben Salah". */
  account: (name: string) => string;
  /** Signed out: the link at the right. */
  signIn: string;
  /** The brand's tag at the start of a bar without a sidebar. */
  tag: string;
};

const DEFAULT_LABELS: TopBarLabels = {
  collapseMenu: "Collapse the menu",
  expandMenu: "Expand the menu",
  openMenu: "Open the menu",
  account: (name) => `Account: ${name}`,
  signIn: "Sign in",
  tag: "Dashboard",
};

export type TopBarProps = {
  /** desktop: 64px bar; phone: menu button, brand, avatar; responsive (default): both by width. */
  form?: "desktop" | "phone" | "responsive";
  /** The signed-in account: the user menu. Leave out when signed out. */
  user?: TopBarUser;
  /** Signed out (no `user`): the "Sign in" link at the right. */
  signInHref?: string;
  /** The trail from the group down to this page; none for a page one level down. */
  breadcrumb?: readonly BreadcrumbItem[];
  /** Desktop: the sidebar toggle; leave out for a page without a sidebar. */
  onToggleSidebar?: () => void;
  /** The sidebar is the rail: the toggle says "Expand the menu". */
  sidebarCollapsed?: boolean;
  /** Phone: the menu button that opens the sidebar drawer; leave out without a sidebar. */
  onOpenMenu?: () => void;
  /** The brand's link (phone; desktop without a sidebar). */
  homeHref?: string;
  /** The theme switch and the menu's Theme row (by default the DarkModeProvider's theme). */
  theme?: Pick<ThemeSwitchProps, "value" | "onChange">;
  /** The user menu's open state (its own by default). */
  userMenuOpen?: boolean;
  defaultUserMenuOpen?: boolean;
  onUserMenuOpenChange?: (open: boolean) => void;
  labels?: Partial<TopBarLabels>;
  /** A static state for previews on the sidebar toggle or the phone menu button (`is-hover`). */
  toggleClassName?: string;
  className?: string;
};

type FormProps = Omit<TopBarProps, "form" | "labels"> & { labels: TopBarLabels };

/** Signed out: "Sign in" (md on a desktop, lg on a phone). */
const SignInLink = ({ href, label, phone }: { href: string; label: string; phone: boolean }) => (
  <ButtonLink as={useLinkComponent()} href={href} size={phone ? "lg" : "md"}>
    {label}
  </ButtonLink>
);

const DesktopTopBar = ({
  user,
  signInHref,
  homeHref = "/",
  breadcrumb,
  onToggleSidebar,
  sidebarCollapsed = false,
  theme,
  userMenuOpen,
  defaultUserMenuOpen,
  onUserMenuOpenChange,
  labels,
  toggleClassName,
  className,
}: FormProps) => (
  <header className={cx("dn-top-bar", className)}>
    {onToggleSidebar ? (
      <IconButton
        label={sidebarCollapsed ? labels.expandMenu : labels.collapseMenu}
        icon="sidebar"
        className={toggleClassName}
        onClick={onToggleSidebar}
      />
    ) : (
      // Without a sidebar the bar starts with the small brand and its tag.
      <Brand href={homeHref} size="sm" tag={labels.tag} />
    )}
    {breadcrumb && breadcrumb.length > 0 && <Breadcrumb items={breadcrumb} className="dn-top-bar__crumbs" />}
    <div className="dn-top-bar__end">
      <ThemeSwitch size="sm" {...theme} />
      {(user || signInHref !== undefined) && <span className="dn-top-bar__divider" aria-hidden="true"></span>}
      {user ? (
        <UserMenu
          {...user}
          theme={theme}
          open={userMenuOpen}
          defaultOpen={defaultUserMenuOpen}
          onOpenChange={onUserMenuOpenChange}
        />
      ) : (
        signInHref !== undefined && <SignInLink href={signInHref} label={labels.signIn} phone={false} />
      )}
    </div>
  </header>
);

const PhoneTopBar = ({
  user,
  signInHref,
  onOpenMenu,
  homeHref = "/",
  theme,
  userMenuOpen,
  defaultUserMenuOpen,
  onUserMenuOpenChange,
  labels,
  toggleClassName,
  className,
}: FormProps) => {
  const [open, setOpen] = useOpenState({
    open: userMenuOpen,
    defaultOpen: defaultUserMenuOpen,
    onOpenChange: onUserMenuOpenChange,
  });
  const headerRef = useRef<HTMLElement>(null);
  const avatarRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), [setOpen]);
  useDismiss({ open, onClose: close, inside: headerRef, returnTo: avatarRef });
  return (
    <header ref={headerRef} className={cx("dn-top-bar dn-top-bar--phone", className)}>
      {onOpenMenu && <IconButton label={labels.openMenu} icon="menu" size="lg" className={toggleClassName} onClick={onOpenMenu} />}
      <Brand href={homeHref} size="sm" />
      {!user && signInHref !== undefined && (
        <div className="dn-top-bar__end">
          <SignInLink href={signInHref} label={labels.signIn} phone />
        </div>
      )}
      {user && (
        <button
          ref={avatarRef}
          type="button"
          className={cx("dn-top-bar__avatar-button", open && "is-open")}
          aria-label={labels.account(user.name)}
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Avatar name={user.name} />
        </button>
      )}
      {user && open && (
        // The design draws no place for the open panel on a phone: it hangs
        // from the bar's right end, 16px under it, as on a desktop.
        <div className="dn-account-anchor is-open self-stretch">
          <div className="dn-account-anchor__panel">
            <UserMenuPanel {...user} theme={theme} onFollow={close} />
          </div>
        </div>
      )}
    </header>
  );
};

/**
 * The dashboard's top bar (`dn-top-bar`): the sidebar toggle and the
 * breadcrumb on the left, the theme switch and the user menu on the right;
 * on a phone the menu button (it opens the sidebar drawer), the brand and
 * the avatar button that opens the user menu.
 */
const TopBar = ({ form = "responsive", labels: given, className, ...rest }: TopBarProps) => {
  const labels = { ...DEFAULT_LABELS, ...given };
  return (
    <>
      {form !== "phone" && (
        <DesktopTopBar
          {...rest}
          labels={labels}
          className={cx(form === "responsive" && "max-desktop:hidden", className)}
        />
      )}
      {form !== "desktop" && (
        <PhoneTopBar {...rest} labels={labels} className={cx(form === "responsive" && "desktop:hidden", className)} />
      )}
    </>
  );
};

export default TopBar;
