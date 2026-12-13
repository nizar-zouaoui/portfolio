import type { Gallery } from "./types";
import { AccountTrigger } from "../components/AccountMenu";
import UserMenu, { UserMenuPanel } from "../components/UserMenu";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";
const signOut = () => {};

const amira = { name: "Amira Ben Salah", email: "amira.bensalah@example.test", roleName: "Dentist", patientSiteHref: LINK, onSignOut: signOut };
const light = { value: "light" } as const;

export const gallery: Gallery = {
  root: ["dn-account-trigger", "dn-account-menu", "dn-account-anchor"],
  items: [
    <AccountTrigger name="Amira Ben Salah" roleName="Dentist" />,
    <AccountTrigger name="Amira Ben Salah" roleName="Dentist" className="is-hover" />,
    <AccountTrigger name="Amira Ben Salah" roleName="Dentist" className="is-focus" />,
    <AccountTrigger name="Amira Ben Salah" roleName="Dentist" open />,
    <UserMenuPanel {...amira} theme={light} />,
    <UserMenuPanel
      name="Karim Haddad"
      email="karim.haddad@example.test"
      roleName="Administrator"
      patientSiteHref={LINK}
      onSignOut={signOut}
      theme={light}
    />,
    <UserMenu {...amira} theme={light} defaultOpen />,
    // Dark theme.
    <UserMenuPanel {...amira} theme={light} />,
    <AccountTrigger name="Amira Ben Salah" roleName="Dentist" />,
    <AccountTrigger name="Amira Ben Salah" roleName="Dentist" open />,
  ],
};
