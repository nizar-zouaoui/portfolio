import React from "react";
import { Link } from "react-router";

import {
  ButtonLink,
  LegacyDarkMode as DarkMode,
  LegacyNavBar as NavBar,
  LegacyUserMenu as UserMenu,
  NavMenuButton,
} from "@nizar-repo/ui";
import useAuth from "contexts/AuthContext/useAuth";

import NavBarLinks, { LinkProp } from "../NavBarLinks";
import { SIDEBAR_ID } from "../SideBar";

const LINKS: LinkProp[] = [
  {
    pageName: "Home",
    path: "/",
  },
  {
    pageName: "About us",
    path: "/about-us",
  },
];

export interface NavBarMenu {
  open: boolean;
  toggle: () => void;
  buttonRef: React.RefObject<HTMLButtonElement | null>;
}

/** The signed-in account's menu, or the Login link. */
export const AccountControls: React.FC = () => {
  const { logout, userData } = useAuth();
  return userData ? (
    <UserMenu
      username={userData.username}
      email={userData.email}
      onLogout={logout}
    />
  ) : (
    <ButtonLink as={Link} to="/login" size="sm">
      Sign in
    </ButtonLink>
  );
};

/** `menu`: the button that opens the clinic menu (the sidebar) on phones. */
export default function Navbar({ menu }: { menu?: NavBarMenu }) {
  return (
    <NavBar
      menuButton={
        menu && (
          <NavMenuButton
            open={menu.open}
            onToggle={menu.toggle}
            controls={SIDEBAR_ID}
            buttonRef={menu.buttonRef}
          />
        )
      }
      home={
        <Link to="/" className="nav-brand">
          Home
        </Link>
      }
      links={<NavBarLinks links={LINKS} />}
      controls={<AccountControls />}
      themeSwitch={<DarkMode />}
    />
  );
}
