import type { Gallery } from "./types";
import Button, { type ButtonDesignVariant } from "../components/Button";
import ButtonLink from "../components/Button/ButtonLink";

const row = (variant: ButtonDesignVariant, label: string, loadingLabel: string) => [
  <Button type="button" variant={variant}>{label}</Button>,
  <Button type="button" variant={variant} className="is-hover">{label}</Button>,
  <Button type="button" variant={variant} className="is-focus">{label}</Button>,
  <Button type="button" variant={variant} className="is-pressed">{label}</Button>,
  <Button type="button" variant={variant} loading loadingLabel={loadingLabel}>{label}</Button>,
  <Button type="button" variant={variant} disabled>{label}</Button>,
];

export const gallery: Gallery = {
  root: "dn-button",
  items: [
    ...row("primary", "Save patient", "Saving..."),
    ...row("secondary", "Cancel", "Cancel"),
    ...row("quiet", "Appointments", "Appointments"),
    ...row("destructive", "Archive", "Archiving..."),
    ...row("destructive-outline", "Suspend", "Suspending..."),
    ...row("destructive-quiet", "Archive", "Archive"),
    // Sizes
    <Button type="button" size="sm">Edit</Button>,
    <Button type="button">Search</Button>,
    <Button type="button" size="lg">I am a patient</Button>,
    // With a left icon
    <Button type="button" icon="plus">Add patient</Button>,
    <Button type="button" variant="secondary" size="sm" icon="calendar">Appointments</Button>,
    <Button type="button" variant="quiet" size="sm" icon="edit">Edit</Button>,
    <Button type="button" variant="destructive-quiet" size="sm" icon="archive">Archive</Button>,
    // Links
    <ButtonLink href="#" icon="search">Find a dentist</ButtonLink>,
    <ButtonLink href="#" variant="secondary">Choose another time</ButtonLink>,
    <ButtonLink href="#" variant="secondary" size="lg">I am a dentist</ButtonLink>,
    // Full width
    <Button type="button" size="lg" full>Continue to book</Button>,
    // Dark theme
    <Button type="button">Save patient</Button>,
    <Button type="button" className="is-hover">Save patient</Button>,
    <Button type="button" variant="secondary">Cancel</Button>,
    <Button type="button" variant="quiet">Appointments</Button>,
    <Button type="button" variant="destructive">Archive</Button>,
    <Button type="button" variant="destructive-outline">Suspend</Button>,
    <Button type="button" variant="destructive-quiet">Archive</Button>,
    <Button type="button" loading loadingLabel="Saving...">Save patient</Button>,
    <Button type="button" className="is-focus">Save patient</Button>,
    <Button type="button" disabled>Save patient</Button>,
  ],
};
