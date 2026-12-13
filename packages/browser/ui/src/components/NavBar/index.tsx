"use client";

import React, { useCallback, useId, useRef } from "react";

import AccountMenu, { type AccountMenuItem } from "../AccountMenu";
import Avatar from "../Avatar";
import Brand from "../Brand";
import Button from "../Button";
import ButtonLink from "../Button/ButtonLink";
import Icon, { type IconName } from "../Icon";
import { AppLink, useLinkComponent } from "../links";
import ThemeSwitch, { ThemeRow, type ThemeSwitchProps } from "../ThemeSwitch";
import { cx } from "../../utils/classNames";
import { useDismiss, useFocusTrap, useOpenState, useScrollLock } from "../../utils/overlay";

export type NavLinkItem = {
  key: string;
  label: React.ReactNode;
  href: string;
  /** The page you are on: `aria-current="page"` (the soft teal pill). */
  current?: boolean;
  /** The icon of the row in the phone sheet (Home `home`, Find a dentist `search`, About us `info`). */
  icon?: IconName;
  /** A static state for previews (`is-hover`, `is-focus`, `is-pressed`). */
  className?: string;
};

/** The patient site's page links. Signed in, "Find a dentist" moves into the account menu. */
export const navBarLinks = ({
  home,
  findDentist,
  aboutUs,
  signedIn,
  current,
}: {
  home: string;
  findDentist: string;
  aboutUs: string;
  signedIn: boolean;
  /** "home", "findDentist" or "aboutUs". */
  current?: string;
}): NavLinkItem[] => {
  const list: (NavLinkItem | null)[] = [
      { key: "home", label: "Home", href: home, icon: "home" },
      signedIn ? null : { key: "findDentist", label: "Find a dentist", href: findDentist, icon: "search" },
      { key: "aboutUs", label: "About us", href: aboutUs, icon: "info" },
  ];
  return list
    .filter((item): item is NavLinkItem => item !== null)
    .map((item) => (item.key === current ? { ...item, current: true } : item));
};

export type NavBarAccount = {
  /** The account's name; "Account" until it is known. */
  name?: string;
  email?: React.ReactNode;
  /** The account rows (`accountMenuItems(...)`): in the menu and in the phone sheet. */
  items: readonly AccountMenuItem[];
  onSignOut: () => void;
  /** While the sign-out runs: the sheet's button says "Signing out...". */
  signingOut?: boolean;
};

export type NavBarLabels = {
  main: string;
  signIn: React.ReactNode;
  signOut: React.ReactNode;
  signingOut: React.ReactNode;
  theme: React.ReactNode;
  openMenu: string;
  closeMenu: string;
};

const DEFAULT_LABELS: NavBarLabels = {
  main: "Main",
  signIn: "Sign in",
  signOut: "Sign out",
  signingOut: "Signing out...",
  theme: "Theme",
  openMenu: "Open the menu",
  closeMenu: "Close the menu",
};

export type NavBarProps = {
  /**
   * desktop: the 72px bar; phone: the 64px bar with its sheet; responsive
   * (default): both, the desktop one from 600px, the phone one below.
   */
  form?: "desktop" | "phone" | "responsive";
  /** The brand's link. */
  homeHref?: string;
  /** The page links (`navBarLinks(...)`). */
  links: readonly NavLinkItem[];
  /** Signed in: the account (menu on desktop, folded into the sheet on a phone). */
  account?: NavBarAccount;
  /** Signed out: where "Sign in" goes. */
  signInHref?: string;
  /** The theme switch (by default the DarkModeProvider's theme). */
  theme?: Pick<ThemeSwitchProps, "value" | "onChange">;
  /** The phone sheet's open state (its own by default). */
  sheetOpen?: boolean;
  defaultSheetOpen?: boolean;
  onSheetOpenChange?: (open: boolean) => void;
  /** The desktop account menu's open state (its own by default). */
  accountMenuOpen?: boolean;
  defaultAccountMenuOpen?: boolean;
  onAccountMenuOpenChange?: (open: boolean) => void;
  /** The warning bar under the bar (a Notice, bar form): only for an unconfirmed email. */
  notice?: React.ReactNode;
  labels?: Partial<NavBarLabels>;
  className?: string;
};

/** A link of the desktop bar (`dn-navbar__link`); the current page is a soft teal pill with `aria-current="page"`. */
export const NavBarLink = ({ link }: { link: NavLinkItem }) => (
  <AppLink
    href={link.href}
    className={cx("dn-navbar__link", link.className)}
    aria-current={link.current ? "page" : undefined}
  >
    {link.label}
  </AppLink>
);

type FormProps = Omit<NavBarProps, "form" | "notice" | "labels"> & { labels: NavBarLabels };

const DesktopBar = ({
  homeHref = "/",
  links,
  account,
  signInHref = "/login",
  theme,
  accountMenuOpen,
  defaultAccountMenuOpen,
  onAccountMenuOpenChange,
  labels,
  className,
}: FormProps) => {
  const Link = useLinkComponent();
  return (
    <header className={cx("dn-navbar", className)}>
      <nav className="dn-navbar__inner" aria-label={labels.main}>
        <Brand href={homeHref} />
        <ul className="dn-navbar__links">
          {links.map((link) => (
            <li key={link.key}>
              <NavBarLink link={link} />
            </li>
          ))}
        </ul>
        <div className="dn-navbar__end">
          <ThemeSwitch size="sm" {...theme} />
          {account ? (
            <AccountMenu
              name={account.name}
              email={account.email}
              items={account.items}
              onSignOut={account.onSignOut}
              open={accountMenuOpen}
              defaultOpen={defaultAccountMenuOpen}
              onOpenChange={onAccountMenuOpenChange}
            />
          ) : (
            <ButtonLink as={Link} href={signInHref}>
              {labels.signIn}
            </ButtonLink>
          )}
        </div>
      </nav>
    </header>
  );
};

const SheetLink = ({
  href,
  icon,
  label,
  current,
  external,
  className,
  onFollow,
}: {
  href: string;
  icon?: IconName;
  label: React.ReactNode;
  current?: boolean;
  external?: boolean;
  className?: string;
  onFollow: () => void;
}) => (
  <li>
    <AppLink
      href={href}
      className={cx("dn-navbar__sheet-link", className)}
      aria-current={current ? "page" : undefined}
      onClick={onFollow}
    >
      {icon && <Icon name={icon} />}
      <span>{label}</span>
      {external && (
        <span className="dn-navbar__sheet-end">
          <Icon name="arrow-up-right" />
        </span>
      )}
    </AppLink>
  </li>
);

const PhoneBar = ({
  homeHref = "/",
  links,
  account,
  signInHref = "/login",
  theme,
  sheetOpen,
  defaultSheetOpen,
  onSheetOpenChange,
  labels,
  className,
}: FormProps) => {
  const Link = useLinkComponent();
  const [open, setOpen] = useOpenState({ open: sheetOpen, defaultOpen: defaultSheetOpen, onOpenChange: onSheetOpenChange });
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const sheetId = useId();
  const close = useCallback(() => setOpen(false), [setOpen]);
  useDismiss({ open, onClose: close, inside: headerRef, returnTo: toggleRef });
  useFocusTrap(open, headerRef);
  useScrollLock(open);

  const siteLinks = (
    <ul className="dn-navbar__sheet-list">
      {links.map((link) => (
        <SheetLink
          key={link.key}
          href={link.href}
          icon={link.icon}
          label={link.label}
          current={link.current}
          onFollow={close}
        />
      ))}
    </ul>
  );
  const divider = <div className="dn-navbar__sheet-divider" role="separator"></div>;
  const themeRow = <ThemeRow size="lg" nameBy="label" rowLabel={labels.theme} {...theme} />;

  return (
    <header ref={headerRef} className={cx("dn-navbar dn-navbar--phone", open && "is-open", className)}>
      <div className="dn-navbar__inner">
        <Brand href={homeHref} size="sm" />
        <button
          ref={toggleRef}
          type="button"
          className={cx("dn-navbar__toggle", open && "is-open")}
          aria-label={open ? labels.closeMenu : labels.openMenu}
          title={open ? labels.closeMenu : labels.openMenu}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? "x" : "menu"} />
        </button>
      </div>
      <div className="dn-navbar__sheet" id={sheetId}>
        {account ? (
          <>
            <div className="dn-navbar__sheet-account">
              <Avatar name={account.name ?? "Account"} size="lg" />
              <div>
                <p className="dn-navbar__sheet-name">{account.name ?? "Account"}</p>
                {account.email !== undefined && account.email !== null && (
                  <p className="dn-navbar__sheet-email">{account.email}</p>
                )}
              </div>
            </div>
            <ul className="dn-navbar__sheet-list">
              {account.items
                .filter((item) => item.href !== undefined)
                .map((item) => (
                  <SheetLink
                    key={item.key}
                    href={item.href ?? ""}
                    icon={item.icon}
                    label={item.label}
                    current={item.current}
                    external={item.external}
                    onFollow={() => {
                      item.onClick?.();
                      close();
                    }}
                  />
                ))}
            </ul>
            {divider}
            {siteLinks}
            {divider}
            {themeRow}
            <div className="dn-navbar__sheet-cta">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                full
                icon="sign-out"
                loading={account.signingOut}
                loadingLabel={labels.signingOut}
                onClick={() => {
                  close();
                  account.onSignOut();
                }}
              >
                {labels.signOut}
              </Button>
            </div>
          </>
        ) : (
          <>
            {siteLinks}
            {divider}
            {themeRow}
            <div className="dn-navbar__sheet-cta">
              <ButtonLink as={Link} href={signInHref} size="lg" full onClick={close}>
                {labels.signIn}
              </ButtonLink>
            </div>
          </>
        )}
      </div>
    </header>
  );
};

/**
 * The patient site's bar (`dn-navbar`): the brand, the page links, the
 * theme switch and Sign in or the account menu; on a phone the 64px bar
 * whose menu button drops one sheet with the links, the account, Theme and
 * Sign in or Sign out. The sheet takes the focus, keeps Tab inside the bar,
 * closes on Escape (focus back on the button), on a press outside and when a
 * link is followed, and stops the page from scrolling while it is open.
 */
const NavBar = ({ form = "responsive", notice, labels: given, className, ...rest }: NavBarProps) => {
  const labels = { ...DEFAULT_LABELS, ...given };
  return (
    <>
      {form !== "phone" && (
        <DesktopBar {...rest} labels={labels} className={cx(form === "responsive" && "max-desktop:hidden", className)} />
      )}
      {form !== "desktop" && (
        <PhoneBar {...rest} labels={labels} className={cx(form === "responsive" && "desktop:hidden", className)} />
      )}
      {notice}
    </>
  );
};

export default NavBar;
