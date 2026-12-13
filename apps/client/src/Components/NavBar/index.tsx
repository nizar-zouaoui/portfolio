"use client";

import { useContext } from "react";

import { ToastContext } from "@nizar-repo/toast/Context/ToastContext";
import Toasts from "@nizar-repo/toast/Toasts";
import { LegacyDarkMode as DarkMode, LegacyNavBar as NavBar } from "@nizar-repo/ui";

import Link from "next/link";

import { useAuthStatus } from "hooks/useAuthStatus";

import Links, { LinkProp } from "./Links";
import UserIcon from "./UserIcon";

const HOME: LinkProp = { pageName: "Home", path: "/" };
const FIND_A_DENTIST: LinkProp = { pageName: "Find a dentist", path: "/doctors" };
const ABOUT_US: LinkProp = { pageName: "About us", path: "/about-us" };

/**
 * The bar's links. Signed in, "Find a dentist" and the account's pages move
 * into the name button's menu (see UserIcon); the bar keeps Home and About us.
 */
export const barLinks = (signedIn: boolean): LinkProp[] =>
  signedIn ? [HOME, ABOUT_US] : [HOME, FIND_A_DENTIST, ABOUT_US];

export default function Navbar() {
  const toastContext = useContext(ToastContext);
  const toasts = toastContext?.toasts ?? [];
  const hasSession = useAuthStatus();
  const links = barLinks(hasSession);
  return (
    <>
      <Toasts toasts={toasts} />
      <NavBar
        home={
          <Link href="/" className="nav-brand">
            Home
          </Link>
        }
        links={<Links links={links} />}
        mobileLinks
        controls={<UserIcon />}
        themeSwitch={<DarkMode />}
      />
    </>
  );
}
