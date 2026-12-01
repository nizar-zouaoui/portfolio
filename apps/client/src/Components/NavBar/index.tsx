"use client";

import { useContext } from "react";

import { ToastContext } from "@nizar-repo/toast/Context/ToastContext";
import Toasts from "@nizar-repo/toast/Toasts";
import { DarkMode, NavBar } from "@nizar-repo/ui";

import Link from "next/link";

import { useAuthStatus } from "hooks/useAuthStatus";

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
    pageName: "About us",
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
