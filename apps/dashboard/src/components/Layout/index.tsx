import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Outlet } from "react-router";

import Toasts from "@nizar-repo/toast/Toasts";
import useAccess from "contexts/AuthContext/useAccess";

import ConfirmEmailNotice from "components/ConfirmEmailNotice";

import { links, visibleSideBarLinks } from "./links";
import Navbar from "./NavBar";
import PageHeader from "./PageHeader";
import SideBar, { SIDEBAR_ID } from "./SideBar";
import useLayout from "./useLayout";

// Extract PageName as a union of pageName values
export type PageName = (typeof links)[number]["pageName"];

const Layout: React.FC = () => {
  const { hasClinicAccess, toasts } = useLayout();
  const { can } = useAccess();
  const sideBarLinks = useMemo(() => visibleSideBarLinks(can), [can]);
  // Below `md` the sidebar is a drawer opened from the navbar.
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  // A closed drawer gives the focus back to the menu button when it held it.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !menuOpen) {
      const active = document.activeElement;
      const sidebar = document.getElementById(SIDEBAR_ID);
      if (!active || active === document.body || sidebar?.contains(active)) {
        menuButtonRef.current?.focus();
      }
    }
    wasOpen.current = menuOpen;
  }, [menuOpen]);

  return (
    <div className="flex flex-col h-screen">
      <Toasts toasts={toasts} />
      <Navbar
        menu={
          hasClinicAccess
            ? {
                open: menuOpen,
                toggle: () => setMenuOpen((open) => !open),
                buttonRef: menuButtonRef,
              }
            : undefined
        }
      />
      <ConfirmEmailNotice />
      <div className="flex grow">
        {hasClinicAccess && (
          <SideBar links={sideBarLinks} open={menuOpen} onClose={closeMenu} />
        )}
        <div className="flex min-w-0 grow flex-col">
          {hasClinicAccess && <PageHeader />}
          <div className="grow mt-12">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Layout;
