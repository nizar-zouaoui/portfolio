import type { Gallery } from "./types";
import IconButton from "../components/IconButton";
import TopBar, { type TopBarUser } from "../components/TopBar";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";
const noop = () => {};
const light = { value: "light" } as const;

const amira: TopBarUser = {
  name: "Amira Ben Salah",
  email: "amira.bensalah@example.test",
  roleName: "Dentist",
  patientSiteHref: LINK,
  onSignOut: noop,
};
const crumbs = [{ label: "Clinic" }, { label: "Patients" }];

const desktop = (open: boolean) => (
  <TopBar
    form="desktop"
    user={amira}
    breadcrumb={crumbs}
    onToggleSidebar={noop}
    theme={light}
    defaultUserMenuOpen={open}
  />
);
const toggle = (className?: string) => (
  <IconButton label="Collapse the menu" icon="sidebar" className={className} title={undefined} />
);

/** Why the account trigger differs from the preview wherever it has a role line. */
const TRIGGER_NAME =
  "The account trigger is named \"{name}, {role}\" (aria-label) so the name and the role line are read apart; the preview has no such attribute.";

export const gallery: Gallery = {
  root: ["dn-top-bar", "dn-icon-button"],
  items: [
    desktop(false),
    desktop(true),
    // Parts: the toggle on its own.
    toggle(),
    toggle("is-hover"),
    toggle("is-focus"),
    // Phone.
    <TopBar form="phone" user={amira} onOpenMenu={noop} homeHref={LINK} theme={light} />,
    <TopBar form="phone" user={amira} onOpenMenu={noop} homeHref={LINK} theme={light} toggleClassName="is-hover" defaultUserMenuOpen />,
    // Dark theme.
    desktop(true),
  ],
  exceptions: [
    {
      index: 0,
      reason: TRIGGER_NAME,
      allow: ["header.dn-top-bar > div.dn-top-bar__end[0] > div.dn-account-anchor[0] > button.dn-account-trigger[0]: attribute aria-label="],
    },
    {
      index: 1,
      reason: TRIGGER_NAME,
      allow: ["header.dn-top-bar > div.dn-top-bar__end[0] > div.dn-account-anchor[0] > button.dn-account-trigger[0]: attribute aria-label="],
    },
    {
      index: 7,
      reason: TRIGGER_NAME,
      allow: ["header.dn-top-bar > div.dn-top-bar__end[0] > div.dn-account-anchor[0] > button.dn-account-trigger[0]: attribute aria-label="],
    },
    {
      index: 6,
      reason:
        "The preview draws the phone account button open without its panel and the hovered menu button without its title; the component renders both (the panel under the bar, a tooltip on every icon button).",
      allow: ["header.dn-top-bar > button.dn-icon-button[0]: attribute title=", "header.dn-top-bar > div.dn-account-anchor[0]: <div> not in the preview"],
    },
  ],
};
