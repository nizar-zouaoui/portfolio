import React from "react";

import Icons from "../../components/Icons";

export interface INavBar {
  /** The brand link ("Home"), the app's own router link with `nav-brand`. */
  home: React.ReactNode;
  /** The page links, the app's own router links with `nav-link`. */
  links?: React.ReactNode;
  /** Show `links` in a second row on phones (below `md`). */
  mobileLinks?: boolean;
  /** The account controls (user menu, sign-in, dashboard) before the theme switch. */
  controls?: React.ReactNode;
  /** The theme switch, last on the right. */
  themeSwitch?: React.ReactNode;
  /** A button before the brand on phones (the dashboard's menu drawer). */
  menuButton?: React.ReactNode;
}

/**
 * The navbar of both apps: brand on the left, page links, account controls
 * and the theme switch on the right. Each app passes its own router links;
 * the look is the same everywhere.
 */
/** @deprecated The old navbar of both apps, kept until their frames move to the design's NavBar (patient site) and TopBar (dashboard). Exported as LegacyNavBar. */
const NavBar: React.FC<INavBar> = ({
  home,
  links,
  mobileLinks = false,
  controls,
  themeSwitch,
  menuButton,
}) => (
  <nav className="unified-navbar sticky top-0 z-50 px-4 sm:px-8 lg:px-16">
    <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4">
      <div className="flex min-w-0 shrink-0 items-center gap-2">
        {menuButton}
        <div className="flex items-center gap-0 text-gray-800 dark:text-gray-100">
          <Icons.Home size="lg" />
          {home}
        </div>
      </div>

      <div className="flex min-w-0 items-center gap-4">
        {links && (
          <div className="hidden items-center gap-1 md:flex">{links}</div>
        )}
        <div className="flex min-w-0 items-center gap-2">
          {controls}
          {themeSwitch}
        </div>
      </div>
    </div>

    {links && mobileLinks && (
      <div className="flex flex-wrap gap-1 border-t border-neutral-200 py-2 md:hidden dark:border-neutral-700">
        {links}
      </div>
    )}
  </nav>
);

export default NavBar;

export interface IMenuButton {
  open: boolean;
  onToggle: () => void;
  /** The id of the element the button opens. */
  controls: string;
  buttonRef?: React.Ref<HTMLButtonElement>;
}

/**
 * The phone menu button of a navbar (hidden from `md` up).
 * @deprecated Use the NavBar's own phone toggle, or the TopBar's menu button.
 */
export const NavMenuButton: React.FC<IMenuButton> = ({
  open,
  onToggle,
  controls,
  buttonRef,
}) => (
  <button
    ref={buttonRef}
    type="button"
    onClick={onToggle}
    aria-expanded={open}
    aria-controls={controls}
    aria-label={open ? "Close the menu" : "Open the menu"}
    className="nav-control -ml-2 p-2 md:hidden"
  >
    {open ? <Icons.Close size="lg" /> : <Icons.Menu size="lg" />}
  </button>
);
