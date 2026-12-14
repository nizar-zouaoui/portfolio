import { useMemo, useState } from "react";
import { Outlet, useLocation, useNavigation } from "react-router";

import Toasts from "@nizar-repo/toast/Toasts";
import { DashboardShell, LinkProvider } from "@nizar-repo/ui";
import useAccess from "contexts/AuthContext/useAccess";

import ConfirmEmailNotice from "components/ConfirmEmailNotice";

import { breadcrumbFor, sidebarGroupsFor } from "./links";
import { PageCrumbContext } from "./pageCrumb";
import RouterLink from "./RouterLink";
import useLayout, { patientSiteHref } from "./useLayout";
import usePracticeBlock from "./usePracticeBlock";
import useWaitingBookings from "./useWaitingBookings";

/**
 * Layout utilities on the shell for a real, scrolling page (the boards are
 * one screen tall): the shell fills the window; on a desktop the sidebar
 * stays in view while the page scrolls and scrolls on its own when the
 * window is short; the phone drawer covers the window, not the whole page;
 * the sidebar and the page never wrap under each other.
 */
const SHELL_LAYOUT = [
  "min-h-dvh flex-nowrap",
  "[&>.dn-sidebar]:sticky [&>.dn-sidebar]:top-0 [&>.dn-sidebar]:h-dvh [&>.dn-sidebar]:overflow-y-auto",
  "[&>.dn-sidebar-drawer]:fixed [&>.dn-sidebar-drawer]:z-40",
  "[&>.dn-sidebar-drawer_.dn-sidebar]:overflow-y-auto",
].join(" ");

/**
 * The frame of every dashboard page (DashboardShell): the sidebar (rail,
 * phone drawer) for an account with clinic access, the top bar with the
 * breadcrumb, the theme switch and the user menu (or "Sign in"), the
 * "Please confirm your email address." bar, then `main`, where each page
 * starts with its PageHeader. A route whose data loads shows the Loader in
 * `main` and the frame stays. Toasts are mounted once, here.
 *
 * `loading`: the router's first load (its hydrate fallback).
 */
const Layout = ({ loading = false }: { loading?: boolean }) => {
  const { hasClinicAccess, toasts, account } = useLayout();
  const { can } = useAccess();
  const { pathname } = useLocation();
  const navigation = useNavigation();
  const waitingBookings = useWaitingBookings();
  const practice = usePracticeBlock();
  const [record, setRecord] = useState<string | undefined>(undefined);
  // The Loader takes main's place only on the way to another page. A new
  // query on the same page (sorting, paging, a search the list writes into
  // the address) keeps the page mounted: replacing it would reset its state,
  // and a page that writes its query on mount would load again and again.
  const loadingAnotherPage =
    navigation.state === "loading" && navigation.location.pathname !== pathname;

  const groups = useMemo(
    () => (hasClinicAccess ? sidebarGroupsFor(can, { pathname, waitingBookings }) : []),
    [hasClinicAccess, can, pathname, waitingBookings]
  );
  const sidebar = hasClinicAccess ? { groups, homeHref: "/", practice } : undefined;
  const breadcrumb = hasClinicAccess ? breadcrumbFor(pathname, record) : [];

  return (
    <LinkProvider component={RouterLink}>
      <PageCrumbContext.Provider value={setRecord}>
        <DashboardShell
          className={SHELL_LAYOUT}
          sidebar={sidebar}
          topBar={{
            user: account && { ...account, patientSiteHref: patientSiteHref() },
            signInHref: account ? undefined : "/login",
            breadcrumb: breadcrumb.length > 1 ? breadcrumb : undefined,
            homeHref: "/",
          }}
          notice={<ConfirmEmailNotice />}
          routeKey={pathname}
          loading={loading || loadingAnotherPage}
        >
          <Outlet />
        </DashboardShell>
        <Toasts toasts={toasts} />
      </PageCrumbContext.Provider>
    </LinkProvider>
  );
};

export default Layout;
