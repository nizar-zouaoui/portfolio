"use client";
import React from "react";

import { Button, ButtonLink, UserMenu } from "@nizar-repo/ui";

import Link from "next/link";

import useDashboardEntry from "hooks/useDashboardEntry";

import useUserIcon from "./useUserIcon";

const UserIcon: React.FC = () => {
  const showDashboard = useDashboardEntry() === "allowed";
  const { userData, handleLogout, hasSession, loggingOut } = useUserIcon();
  return userData ? (
    <UserMenu
      username={userData.username || "User"}
      email={userData.email}
      loggingOut={loggingOut}
      onLogout={() => {
        void handleLogout();
      }}
    />
  ) : hasSession ? (
    // Signed in, but this page has no user data: offer to log out, and link
    // to the dashboard when the account's role opens it (not for a patient,
    // nor a dentist whose application is not approved yet).
    <div className="flex items-center gap-2">
      {showDashboard && (
        <ButtonLink as={Link} href="/dashboard" size="sm">
          Dashboard
        </ButtonLink>
      )}
      <Button
        variant="outline"
        size="sm"
        disabled={loggingOut}
        onClick={() => {
          void handleLogout();
        }}
      >
        Sign out
      </Button>
    </div>
  ) : (
    <ButtonLink as={Link} href="/login" size="sm">
      Sign in
    </ButtonLink>
  );
};

export default UserIcon;
