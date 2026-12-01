import React from "react";

import { DarkMode } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";

import HomeIcon from "./HomeIcon";
import UserIcon from "./UserIcon";
import NavBarLinks, { LinkProp } from "../NavBarLinks";
import { SIDEBAR_ID } from "../SideBar";

export interface NavBarMenu {
  open: boolean;
  toggle: () => void;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
}

const LINKS: LinkProp[] = [
  {
    pageName: "Home",
    path: "/",
  },
  {
    pageName: "About Us",
    path: "/about-us",
  },
];

/** `menu`: the button that opens the clinic menu (the sidebar) on phones. */
export default function Navbar({ menu }: { menu?: NavBarMenu }) {
  return (
    <nav className="unified-navbar sticky top-0 z-50 px-4 sm:px-8 lg:px-16 min-h-16 h-16">
      <div className="max-w-7xl mx-auto flex justify-between items-center h-full">
        {/* Logo/Home, with the clinic menu's button on phones */}
        <div className="flex shrink-0 items-center gap-2">
          {menu && (
            <button
              ref={menu.buttonRef}
              type="button"
              onClick={menu.toggle}
              aria-expanded={menu.open}
              aria-controls={SIDEBAR_ID}
              aria-label={menu.open ? "Close the menu" : "Open the menu"}
              className="md:hidden -ml-2 rounded-lg p-2 text-gray-800 hover:bg-neutral-100 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500 dark:text-gray-100 dark:hover:bg-neutral-700"
            >
              {menu.open ? <Icons.Close size="lg" /> : <Icons.Menu size="lg" />}
            </button>
          )}
          <HomeIcon />
        </div>

        {/* Navigation Links & Controls */}
        <div className="flex items-center space-x-8">
          {/* Navigation Links */}
          <div className="hidden md:flex items-center space-x-6">
            <NavBarLinks links={LINKS} />
          </div>

          {/* User Controls */}
          <div className="flex items-center space-x-4">
            <UserIcon />
            <DarkMode />
          </div>
        </div>
      </div>
    </nav>
  );
}
