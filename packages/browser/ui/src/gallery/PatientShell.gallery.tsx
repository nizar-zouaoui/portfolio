import type { Gallery } from "./types";
import { accountMenuItems } from "../components/AccountMenu";
import Button from "../components/Button";
import { footerColumns } from "../components/Footer";
import { type NavBarAccount, navBarLinks } from "../components/NavBar";
import Notice from "../components/Notice";
import PatientShell from "../components/PatientShell";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";
const noop = () => {};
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
  onSignOut: noop,
});
const footer = {
  columns: footerColumns({
    findDentist: LINK,
    myAppointments: LINK,
    signUpDentist: LINK,
    dashboard: LINK,
    aboutUs: LINK,
    signIn: LINK,
  }),
  homeHref: LINK,
  bottom: "© 2026 Dentini",
};

const confirmEmail = (
  <Notice
    tone="warning"
    variant="bar"
    role="alert"
    title="Please confirm your email address."
    actions={
      <Button type="button" variant="secondary" size="sm" onClick={noop}>
        Send the link again
      </Button>
    }
  >
    We sent a link to nadia.ferchichi@example.test. Until you open it, you cannot book online, have your account linked
    to your patient record, or apply as a dentist.
  </Notice>
);

// The page itself is demo content (the previews' demo-block), outside the shell's markup.
const page = (
  <>
    <div className="demo-block demo-block--tall">Page content</div>
    <div className="demo-block">Page content</div>
  </>
);
const block = <div className="demo-block">Page content</div>;

export const gallery: Gallery = {
  root: "dn-patient-shell",
  items: [
    <PatientShell
      form="desktop"
      navBar={{ homeHref: LINK, links: links(false, "home"), signInHref: LINK, theme: light }}
      notice={confirmEmail}
      footer={footer}
    >
      {page}
    </PatientShell>,
    // Page widths.
    <PatientShell form="desktop">{block}</PatientShell>,
    <PatientShell form="desktop" width="form">
      {block}
    </PatientShell>,
    <PatientShell form="desktop" width="reading">
      {block}
    </PatientShell>,
    // Phone.
    <PatientShell
      form="phone"
      navBar={{ homeHref: LINK, links: links(false, "home"), signInHref: LINK, theme: light }}
      footer={footer}
    >
      {page}
    </PatientShell>,
    <PatientShell
      form="phone"
      navBar={{ homeHref: LINK, links: links(true), account: account(true), theme: light, defaultSheetOpen: true }}
      footer={footer}
    >
      {page}
    </PatientShell>,
    // Dark theme.
    <PatientShell
      form="desktop"
      navBar={{ homeHref: LINK, links: links(true), account: account(false), theme: light }}
      notice={confirmEmail}
      footer={footer}
    >
      {page}
    </PatientShell>,
  ],
};
