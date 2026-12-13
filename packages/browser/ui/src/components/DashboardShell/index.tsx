"use client";

import React, { useCallback, useEffect, useRef } from "react";

import Loader from "../Loader";
import Sidebar, { SidebarDrawer, type SidebarProps } from "../Sidebar";
import TopBar, { type TopBarProps } from "../TopBar";
import { cx } from "../../utils/classNames";
import { useOpenState } from "../../utils/overlay";

export type DashboardShellProps = Omit<React.HTMLAttributes<HTMLDivElement>, "children"> & {
  /** desktop, phone, or responsive (default: by the window's width). */
  form?: "desktop" | "phone" | "responsive";
  /**
   * The sidebar (expanded, rail, phone drawer). Leave it out for an account
   * without clinic access: no sidebar, no toggle, no menu button.
   */
  sidebar?: Omit<SidebarProps, "rail">;
  /** The top bar (its toggle and menu button are the shell's). */
  topBar: Omit<TopBarProps, "form" | "onToggleSidebar" | "sidebarCollapsed" | "onOpenMenu">;
  /** The rail (collapsed sidebar); the shell's own state by default. */
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** The phone drawer; the shell's own state by default. */
  drawerOpen?: boolean;
  defaultDrawerOpen?: boolean;
  onDrawerOpenChange?: (open: boolean) => void;
  /** The current route (its path): the drawer closes when it changes. */
  routeKey?: string;
  /** A bar under the top bar, above `main` (the "Please confirm your email address." Notice bar). */
  notice?: React.ReactNode;
  /** The page is loading: the Loader is the only child of `main`, the sidebar and top bar stay. */
  loading?: boolean;
  /** The loader's word ("Loading"). */
  loadingLabel?: React.ReactNode;
  /** The page: the PageHeader first, then cards and tables. */
  children?: React.ReactNode;
};

/**
 * The frame of every dashboard page (`dn-dashboard-shell`): the Sidebar (or
 * its rail), and beside it the TopBar and `<main>`. On a phone the TopBar's
 * menu button opens the sidebar as a drawer over the scrim. The shell stays
 * while a page loads.
 */
const DashboardShell = ({
  form = "responsive",
  sidebar,
  topBar,
  collapsed: collapsedProp,
  defaultCollapsed,
  onCollapsedChange,
  drawerOpen,
  defaultDrawerOpen,
  onDrawerOpenChange,
  routeKey,
  notice,
  loading = false,
  loadingLabel,
  children,
  className,
  ...rest
}: DashboardShellProps) => {
  const [collapsed, setCollapsed] = useOpenState({
    open: collapsedProp,
    defaultOpen: defaultCollapsed,
    onOpenChange: onCollapsedChange,
  });
  const [drawer, setDrawer] = useOpenState({
    open: drawerOpen,
    defaultOpen: defaultDrawerOpen,
    onOpenChange: onDrawerOpenChange,
  });
  const closeDrawer = useCallback(() => setDrawer(false), [setDrawer]);

  // A new route closes the drawer.
  const lastRoute = useRef(routeKey);
  useEffect(() => {
    if (lastRoute.current === routeKey) return;
    lastRoute.current = routeKey;
    closeDrawer();
  }, [routeKey, closeDrawer]);

  const phone = form === "phone";
  return (
    <div className={cx("dn-dashboard-shell", phone && "dn-dashboard-shell--phone", className)} {...rest}>
      {sidebar && !phone && (
        <Sidebar
          {...sidebar}
          rail={collapsed}
          className={cx(form === "responsive" && "max-desktop:hidden", sidebar.className)}
        />
      )}
      <div className="dn-dashboard-shell__body">
        <TopBar
          {...topBar}
          form={form}
          onToggleSidebar={sidebar ? () => setCollapsed(!collapsed) : undefined}
          sidebarCollapsed={collapsed}
          onOpenMenu={sidebar ? () => setDrawer(true) : undefined}
        />
        {notice}
        <main className="dn-dashboard-shell__main">
          {loading ? <Loader label={loadingLabel} /> : children}
        </main>
      </div>
      {sidebar && form !== "desktop" && (
        <SidebarDrawer open={drawer} onClose={closeDrawer}>
          <Sidebar {...sidebar} />
        </SidebarDrawer>
      )}
    </div>
  );
};

export default DashboardShell;
