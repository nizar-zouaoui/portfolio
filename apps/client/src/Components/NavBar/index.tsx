"use client";

import { useContext, useState } from "react";

import { ToastContext } from "@nizar-repo/toast/Context/ToastContext";
import Toasts from "@nizar-repo/toast/Toasts";
import {
  accountMenuItems,
  LinkProvider,
  type NavBarAccount,
  navBarLinks,
  PatientShell,
} from "@nizar-repo/ui";
import ConfirmEmailNotice from "Components/EmailConfirmation/ConfirmEmailNotice";
import { AuthContext } from "Contexts/AuthContext";

import { usePathname } from "next/navigation";

import { useAuthStatus } from "hooks/useAuthStatus";
import { useSessionView } from "hooks/useDashboardEntry";

import { type AuthValue, ShellAuthContext } from "./AuthBridge";
import NextLink from "./NextLink";
import { currentPage, type FooterAudience, SITE_PATHS, siteFooterColumns } from "./siteLinks";
import useApplicationLink from "./useApplicationLink";
import useSignOut from "./useSignOut";

/** What the account button shows until the account's name is known: never a wrong name. */
export const NEUTRAL_NAME = "Account";

/** The bar, the account rows and the footer, for the session as it is known now. */
const useShellParts = () => {
  const pathname = usePathname();
  const current = currentPage(pathname);
  // The page's AuthProvider (handed up by the AuthBridge) when there is one.
  const userData = useContext(AuthContext)?.userData ?? null;
  // The readable status cookie: known on the public pages too.
  const hasSession = useAuthStatus();
  // One question to the server (GET /api/session, once per sign-in where no
  // AuthProvider gives the claims) answers the dashboard entry and the name.
  const { entry, username, email } = useSessionView();
  const showApplication = useApplicationLink(hasSession);
  const { signOut, signingOut } = useSignOut();

  const signedIn = Boolean(userData) || hasSession;
  const account: NavBarAccount | undefined = signedIn
    ? {
        name: userData?.username || username || NEUTRAL_NAME,
        email: userData?.email ?? email ?? undefined,
        items: accountMenuItems({
          findDentist: SITE_PATHS.findDentist,
          myAppointments: SITE_PATHS.myAppointments,
          profile: SITE_PATHS.profile,
          application: showApplication ? SITE_PATHS.application : undefined,
          dashboard: entry === "allowed" ? SITE_PATHS.dashboard : undefined,
          current,
        }),
        onSignOut: () => {
          void signOut();
        },
        signingOut,
      }
    : undefined;

  const audience: FooterAudience = !signedIn
    ? "signed-out"
    : entry === "allowed"
      ? "dentist"
      : showApplication
        ? "applicant"
        : entry === "refused"
          ? "patient"
          : "unknown";

  return {
    links: navBarLinks({
      home: SITE_PATHS.home,
      findDentist: SITE_PATHS.findDentist,
      aboutUs: SITE_PATHS.aboutUs,
      signedIn,
      current,
    }),
    account,
    columns: siteFooterColumns(audience),
  };
};

type FrameProps = { warningBar: boolean; children?: React.ReactNode };

const Frame = ({ warningBar, children }: FrameProps) => {
  const { links, account, columns } = useShellParts();
  const toasts = useContext(ToastContext)?.toasts ?? [];
  // The warning bar needs the page's session (AuthProvider, handed up).
  const auth = useContext(AuthContext);
  return (
    <>
      <PatientShell
        className="min-h-screen"
        navBar={{ homeHref: SITE_PATHS.home, links, account, signInHref: SITE_PATHS.signIn }}
        notice={warningBar && auth ? <ConfirmEmailNotice /> : null}
        footer={{ columns, homeHref: SITE_PATHS.home, bottom: null }}
        width="bleed"
      >
        {children}
      </PatientShell>
      {/* Once for the whole site: the stack is fixed to the window's corner. */}
      <Toasts toasts={toasts} />
    </>
  );
};

export type SiteShellProps = {
  /**
   * The account pages: show the "Please confirm your email address." bar
   * while the session (from the AuthProvider inside, through an AuthBridge)
   * has an unconfirmed address. Not on the landing page, About us or the
   * dentists' pages.
   */
  warningBar?: boolean;
  children?: React.ReactNode;
};

/**
 * The patient site's frame (PatientShell): the bar (or the phone bar and its
 * sheet) with the account menu and the theme switch, the warning bar, the
 * page in `<main>`, the footer, and the toasts. Every shared component links
 * through Next's Link. The page decides its own width (PatientShellPage) or
 * fills `<main>` with bands.
 */
const SiteShell = ({ warningBar = false, children }: SiteShellProps) => {
  const [auth, setAuth] = useState<AuthValue | null>(null);
  // An AuthProvider around the shell (none in the app; tests) still counts.
  const outer = useContext(AuthContext);
  // Always the same tree (undefined is "no AuthProvider"), so that the
  // page below is never remounted when the session arrives.
  return (
    <LinkProvider component={NextLink}>
      <ShellAuthContext.Provider value={setAuth}>
        <AuthContext.Provider value={auth ?? outer}>
          <Frame warningBar={warningBar}>{children}</Frame>
        </AuthContext.Provider>
      </ShellAuthContext.Provider>
    </LinkProvider>
  );
};

export default SiteShell;
