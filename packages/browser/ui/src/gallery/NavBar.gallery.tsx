import type { Gallery } from "./types";
import { accountMenuItems, AccountTrigger } from "../components/AccountMenu";
import NavBar, { type NavBarAccount, NavBarLink, navBarLinks } from "../components/NavBar";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";
const signOut = () => {};
const light = { value: "light" } as const;

const links = (signedIn: boolean, current?: string) =>
  navBarLinks({ home: LINK, findDentist: LINK, aboutUs: LINK, signedIn, current });

const account = (dashboard: boolean): NavBarAccount => ({
  name: "Nadia Ferchichi",
  email: "nadia.ferchichi@example.test",
  items: accountMenuItems({
    findDentist: LINK,
    myAppointments: LINK,
    profile: LINK,
    dashboard: dashboard ? LINK : undefined,
    current: "myAppointments",
  }),
  onSignOut: signOut,
});

const findDentist = (className?: string, current?: boolean) => (
  <NavBarLink link={{ key: "findDentist", label: "Find a dentist", href: LINK, className, current }} />
);
const trigger = (className?: string, open?: boolean) => (
  <AccountTrigger name="Nadia Ferchichi" className={className} open={open} />
);

const desktopSignedIn = (
  <NavBar form="desktop" homeHref={LINK} links={links(true)} account={account(false)} theme={light} defaultAccountMenuOpen />
);
const phoneSignedIn = (
  <NavBar form="phone" homeHref={LINK} links={links(true)} account={account(true)} theme={light} defaultSheetOpen />
);

export const gallery: Gallery = {
  root: ["dn-navbar", "dn-navbar__link", "dn-account-trigger"],
  items: [
    <NavBar form="desktop" homeHref={LINK} links={links(false, "home")} signInHref={LINK} theme={light} />,
    desktopSignedIn,
    // States.
    findDentist(),
    findDentist("is-hover"),
    findDentist("is-focus"),
    findDentist("is-pressed"),
    findDentist(undefined, true),
    trigger(),
    trigger("is-hover"),
    trigger("is-focus"),
    trigger(undefined, true),
    // Phone bar.
    <NavBar form="phone" homeHref={LINK} links={links(false, "home")} signInHref={LINK} theme={light} />,
    <NavBar form="phone" homeHref={LINK} links={links(false, "home")} signInHref={LINK} theme={light} defaultSheetOpen />,
    phoneSignedIn,
    // Dark theme.
    desktopSignedIn,
    phoneSignedIn,
  ],
};
