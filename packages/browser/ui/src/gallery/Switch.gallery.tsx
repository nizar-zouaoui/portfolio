import type { Gallery } from "./types";
import { Switch } from "../components/forms/Switch";

const toggle = (
  label: string,
  props: { checked?: boolean; disabled?: boolean; state?: string; size?: "sm"; help?: string } = {},
) => (
  <Switch
    label={label}
    help={props.help}
    checked={props.checked ?? false}
    disabled={props.disabled}
    size={props.size}
    controlClassName={props.state}
  />
);

export const gallery: Gallery = {
  root: "dn-switch",
  items: [
    // States
    toggle("Show archived"),
    toggle("Online booking", { checked: true }),
    toggle("Show archived", { state: "is-hover" }),
    toggle("Online booking", { checked: true, state: "is-hover" }),
    toggle("Show cancelled", { state: "is-focus" }),
    toggle("Online booking", { checked: true, state: "is-focus" }),
    toggle("Show archived", { state: "is-pressed" }),
    toggle("Listed in the doctor search", { disabled: true }),
    toggle("Listed in the doctor search", { checked: true, disabled: true }),
    // With help
    toggle("Listed in the doctor search", {
      checked: true,
      help: "Patients can find your public profile by name, city and speciality.",
    }),
    // Small, above a list
    toggle("Show archived", { size: "sm" }),
    toggle("Show archived", { size: "sm", checked: true }),
    toggle("Show cancelled", { size: "sm", state: "is-focus" }),
    // Dark theme
    toggle("Show archived"),
    toggle("Online booking", { checked: true }),
    toggle("Show cancelled", { state: "is-focus" }),
    toggle("Listed in the doctor search", { disabled: true }),
    toggle("Listed in the doctor search", { checked: true, disabled: true }),
    toggle("Show archived", { size: "sm", checked: true }),
  ],
  exceptions: [
    {
      index: 9,
      reason:
        "the preview names the switch by its label and its help line together (aria-labelledby on the text holding both); the component names it by the label alone and describes it by the help (aria-describedby), so the label span is wrapped",
      allow: ["div.dn-switch"],
    },
  ],
};
