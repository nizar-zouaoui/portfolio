"use client";
import React from "react";

import {
  ButtonLink,
  type ILegacyUserMenuItem as IUserMenuItem,
  LegacyUserMenu as UserMenu,
} from "@nizar-repo/ui";

import Link from "next/link";

import { useSessionView } from "hooks/useDashboardEntry";

import useUserIcon from "./useUserIcon";
import useApplicationLink from "../useApplicationLink";

/** What the button shows until the account's name is known: never a wrong name. */
export const NEUTRAL_NAME = "Account";

type MenuLink = { key: string; label: string; href: string };

/** The menu's links in order; the last item of the menu, "Sign out", follows them. */
export const menuLinks = ({
  application,
  dashboard,
}: {
  application: boolean;
  dashboard: boolean;
}): MenuLink[] => [
  { key: "doctors", label: "Find a dentist", href: "/doctors" },
  { key: "appointments", label: "My appointments", href: "/appointments" },
  { key: "profile", label: "Profile", href: "/profile" },
  ...(application
    ? [{ key: "application", label: "My application", href: "/application" }]
    : []),
  ...(dashboard ? [{ key: "dashboard", label: "Dashboard", href: "/dashboard" }] : []),
];

const UserIcon: React.FC = () => {
  // One question to the server (GET /api/session, once per sign-in on pages
  // without an AuthProvider) answers both the dashboard entry and the name.
  const { entry, username, email } = useSessionView();
  const { userData, handleLogout, hasSession, loggingOut } = useUserIcon();
  const showApplication = useApplicationLink(hasSession);

  if (!userData && !hasSession)
    return (
      <ButtonLink as={Link} href="/login" size="sm">
        Sign in
      </ButtonLink>
    );

  const items: IUserMenuItem[] = menuLinks({
    application: showApplication,
    dashboard: entry === "allowed",
  }).map(({ key, label, href }) => ({
    key,
    render: (props) => (
      <Link href={href} {...props}>
        {label}
      </Link>
    ),
  }));

  return (
    <UserMenu
      username={userData?.username || username || NEUTRAL_NAME}
      email={userData?.email ?? email ?? undefined}
      items={items}
      loggingOut={loggingOut}
      onLogout={() => {
        void handleLogout();
      }}
    />
  );
};

export default UserIcon;
