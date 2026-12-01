"use client";

import { useContext } from "react";

import { ToastContext } from "@nizar-repo/toast/Context/ToastContext";
import Toasts from "@nizar-repo/toast/Toasts";
import { DarkMode } from "@nizar-repo/ui";

import { useAuthStatus } from "hooks/useAuthStatus";

import HomeIcon from "./HomeIcon";
import Links, { LinkProp } from "./Links";
import useApplicationLink from "./useApplicationLink";
import UserIcon from "./UserIcon";

const LINKS: LinkProp[] = [
  {
    pageName: "Home",
    path: "/",
  },
  {
    pageName: "Find a dentist",
    path: "/doctors",
  },
  {
    pageName: "About Us",
    path: "/about-us",
  },
];

/** Shown to every signed-in account: its appointments and its profile. */
export const SIGNED_IN_LINKS: LinkProp[] = [
  { pageName: "My appointments", path: "/appointments" },
  { pageName: "Profile", path: "/profile" },
];

/** Shown to a signed-in account that has an application and no dashboard access. */
export const APPLICATION_LINK: LinkProp = {
  pageName: "My application",
  path: "/application",
};

export default function Navbar() {
  const toastContext = useContext(ToastContext);
  const toasts = toastContext?.toasts ?? [];
  const hasSession = useAuthStatus();
  const showApplication = useApplicationLink(hasSession);
  const links = [
    ...LINKS,
    ...(hasSession ? SIGNED_IN_LINKS : []),
    ...(showApplication ? [APPLICATION_LINK] : []),
  ];
  return (
    <>
      <Toasts toasts={toasts} />
      <nav className="unified-navbar sticky top-0 z-50 px-4 sm:px-8 lg:px-16 py-4">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          {/* Logo/Home */}
          <div className="shrink-0">
            <HomeIcon />
          </div>

          {/* Navigation Links & Controls */}
          <div className="flex items-center space-x-8">
            {/* Navigation Links */}
            <div className="hidden md:flex items-center space-x-6">
              <Links links={links} />
            </div>

            {/* User Controls */}
            <div className="flex items-center space-x-4">
              <UserIcon />
              <DarkMode />
            </div>
          </div>
        </div>

        {/* Mobile Navigation */}
        <div className="md:hidden mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-700 flex flex-wrap gap-x-5 gap-y-2">
          <Links links={links} />
        </div>
      </nav>
    </>
  );
}
