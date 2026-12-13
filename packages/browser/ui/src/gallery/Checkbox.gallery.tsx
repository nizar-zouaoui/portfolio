import type { Gallery } from "./types";
import { CheckboxField } from "../components/forms/Checkbox/CheckboxField";

const ignore = () => {};

const box = (props: { checked?: boolean; disabled?: boolean; className?: string }) => (
  <CheckboxField label="Bookable online" checked={props.checked} disabled={props.disabled} className={props.className} onChange={ignore} />
);

const terms = (checked: boolean, error = "Accept the terms to create your account") => (
  <CheckboxField label="I accept the terms of use" checked={checked} error={error} onChange={ignore} />
);

export const gallery: Gallery = {
  root: "dn-checkbox",
  items: [
    // States
    box({}),
    box({ checked: true }),
    box({ className: "is-hover" }),
    box({ checked: true, className: "is-hover" }),
    box({ className: "is-focus" }),
    box({ checked: true, className: "is-focus" }),
    box({ disabled: true }),
    box({ checked: true, disabled: true }),
    // Invalid
    terms(false),
    terms(true),
    // With help
    <CheckboxField
      label="Bookable online"
      help="Patients can choose this procedure when they book online."
      checked
      onChange={ignore}
    />,
    <CheckboxField
      label="Listed in the doctor search"
      help="Patients can find your public profile by name, city and speciality."
      checked
      onChange={ignore}
    />,
    <CheckboxField label="Remember me on this device" help="Do not use this on a shared computer." onChange={ignore} />,
    // Dark theme
    box({}),
    box({ checked: true }),
    box({ checked: true, className: "is-focus" }),
    box({ disabled: true }),
    box({ checked: true, disabled: true }),
    terms(false, "Accept the terms"),
  ],
};
