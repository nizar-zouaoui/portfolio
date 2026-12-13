import type { Gallery } from "./types";
import AccountMenu, {
  type AccountMenuItem,
  accountMenuItems,
  AccountMenuList,
  AccountMenuPanel,
  AccountMenuRow,
  AccountTrigger,
} from "../components/AccountMenu";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";
const signOut = () => {};

const patientRows = (current?: string, extra: { application?: string; dashboard?: string } = {}) =>
  accountMenuItems({ findDentist: LINK, myAppointments: LINK, profile: LINK, current, ...extra });

const nadia = { name: "Nadia Ferchichi", email: "nadia.ferchichi@example.test" };

/** The previews' demo lists carry an inline reset (a demo layout helper). */
const demoList = { margin: 0, padding: 0, listStyle: "none" } as const;
const row = (item: AccountMenuItem) => <AccountMenuList items={[item]} style={demoList} />;
const profile = (className?: string): AccountMenuItem => ({ key: "profile", label: "Profile", icon: "user-circle", href: LINK, className });

export const gallery: Gallery = {
  root: ["dn-account-menu", "dn-account-menu__list", "dn-account-menu__row", "dn-account-trigger", "dn-account-anchor"],
  items: [
    <AccountMenuPanel {...nadia} items={patientRows("myAppointments")} onSignOut={signOut} />,
    // Row states.
    row(profile()),
    row(profile("is-hover")),
    row(profile("is-focus")),
    row({ key: "appointments", label: "My appointments", icon: "calendar-check", href: LINK, current: true }),
    row({ key: "dashboard", label: "Dashboard", icon: "home", href: LINK, external: true }),
    <AccountMenuRow item={{ label: "Sign out", icon: "sign-out", onClick: signOut }} />,
    // Who sees which rows.
    <AccountMenuPanel {...nadia} items={patientRows("profile")} onSignOut={signOut} />,
    <AccountMenuPanel
      name="Omar Zouari"
      email="omar.zouari@example.test"
      items={patientRows("application", { application: LINK })}
      onSignOut={signOut}
    />,
    <AccountMenuPanel
      name="Amira Ben Salah"
      email="amira.bensalah@example.test"
      items={patientRows(undefined, { dashboard: LINK })}
      onSignOut={signOut}
    />,
    // Trigger.
    <AccountTrigger name="Nadia Ferchichi" />,
    <AccountTrigger name="Nadia Ferchichi" className="is-hover" />,
    <AccountTrigger name="Nadia Ferchichi" className="is-focus" />,
    <AccountTrigger name="Nadia Ferchichi" open />,
    <AccountTrigger name="Mohamed Amine Ben Abdelkader El Ouaer" />,
    // Opened under its trigger.
    <AccountMenu {...nadia} items={patientRows("myAppointments")} onSignOut={signOut} defaultOpen />,
    // Dark theme.
    <AccountMenuPanel
      {...nadia}
      items={patientRows("myAppointments").map((item) => (item.key === "profile" ? { ...item, className: "is-hover" } : item))}
      onSignOut={signOut}
    />,
    <AccountTrigger name="Nadia Ferchichi" />,
    <AccountTrigger name="Nadia Ferchichi" open />,
  ],
};
