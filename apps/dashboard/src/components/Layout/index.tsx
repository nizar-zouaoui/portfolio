import React, { useMemo } from "react";
import { Outlet } from "react-router";

import Toasts from "@nizar-repo/toast/Toasts";
import useAccess from "contexts/AuthContext/useAccess";

import ConfirmEmailNotice from "components/ConfirmEmailNotice";

import { links, visibleSideBarLinks } from "./links";
import Navbar from "./NavBar";
import PageHeader from "./PageHeader";
import SideBar from "./SideBar";
import useLayout from "./useLayout";

// Extract PageName as a union of pageName values
export type PageName = (typeof links)[number]["pageName"];

const Layout: React.FC = () => {
  const { hasClinicAccess, toasts } = useLayout();
  const { can } = useAccess();
  const sideBarLinks = useMemo(() => visibleSideBarLinks(can), [can]);

  return (
    <div className="flex flex-col h-screen">
      <Toasts toasts={toasts} />
      <Navbar />
      <ConfirmEmailNotice />
      <div className="flex grow">
        {hasClinicAccess && <SideBar links={sideBarLinks} />}
        <div className="flex grow flex-col">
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
