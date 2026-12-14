import type { Gallery } from "./types";
import { AccountTrigger } from "../components/AccountMenu";
import UserMenu, { UserMenuPanel } from "../components/UserMenu";

/** The previews link nowhere: their links point at "#". */
const LINK = "#";
const signOut = () => {};

const amira = { name: "Amira Ben Salah", email: "amira.bensalah@example.test", roleName: "Dentist", patientSiteHref: LINK, onSignOut: signOut };
const light = { value: "light" } as const;

/** Why the account trigger differs from the preview wherever it has a role line. */
const TRIGGER_NAME =
  "The account trigger is named \"{name}, {role}\" (aria-label) so the name and the role line are read apart; the preview has no such attribute.";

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
  exceptions: [
    {
      index: 0,
      reason: TRIGGER_NAME,
      allow: ["button.dn-account-trigger: attribute aria-label="],
    },
    {
      index: 1,
      reason: TRIGGER_NAME,
      allow: ["button.dn-account-trigger: attribute aria-label="],
    },
    {
      index: 2,
      reason: TRIGGER_NAME,
      allow: ["button.dn-account-trigger: attribute aria-label="],
    },
    {
      index: 3,
      reason: TRIGGER_NAME,
      allow: ["button.dn-account-trigger: attribute aria-label="],
    },
    {
      index: 6,
      reason: TRIGGER_NAME,
      allow: ["div.dn-account-anchor > button.dn-account-trigger[0]: attribute aria-label="],
    },
    {
      index: 8,
      reason: TRIGGER_NAME,
      allow: ["button.dn-account-trigger: attribute aria-label="],
    },
    {
      index: 9,
      reason: TRIGGER_NAME,
      allow: ["button.dn-account-trigger: attribute aria-label="],
    },
  ],
};
