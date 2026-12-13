import type { Gallery } from "./types";
import { Radio, RadioGroupField } from "../components/forms/RadioGroup";

const ignore = () => {};

const radio = (name: string, props: { checked?: boolean; disabled?: boolean; invalid?: boolean; className?: string } = {}, label = "Check-up") => (
  <Radio
    name={name}
    label={label}
    checked={props.checked ?? false}
    disabled={props.disabled}
    invalid={props.invalid}
    className={props.className}
    onChange={ignore}
  />
);

const reasons = (name: string) => (
  <RadioGroupField
    legend="Reason for the visit"
    name={name}
    layout="cards"
    value="checkup"
    onChange={ignore}
    options={[
      { value: "checkup", label: "Check-up and cleaning", detail: "(30 minutes, price 40 DT)" },
      { value: "filling", label: "Filling", detail: "(60 minutes, price 70 DT)" },
    ]}
  />
);

export const gallery: Gallery = {
  root: ["dn-radio", "dn-radio-group"],
  items: [
    // States
    radio("rg1"),
    radio("rg2", { checked: true }),
    radio("rg3", { className: "is-hover" }),
    radio("rg4", { checked: true, className: "is-hover" }),
    radio("rg5", { className: "is-focus" }),
    radio("rg6", { checked: true, className: "is-focus" }),
    radio("rg7", { invalid: true }),
    radio("rg8", { disabled: true }),
    radio("rg9", { checked: true, disabled: true }),
    // Layouts
    <RadioGroupField
      legend="Payment"
      name="rg10"
      value="paid"
      onChange={ignore}
      options={[
        { value: "paid", label: "Paid" },
        { value: "pending", label: "Pending" },
        { value: "practice", label: "To pay at the practice", help: "The dentist records the payment after the visit." },
      ]}
    />,
    <RadioGroupField
      legend="Language"
      name="rg11"
      layout="horizontal"
      value="fr"
      onChange={ignore}
      options={[
        { value: "fr", label: "French" },
        { value: "ar", label: "Arabic" },
        { value: "en", label: "English" },
      ]}
    />,
    // Cards
    reasons("rg12"),
    // Dark theme
    reasons("rg14"),
    radio("rg15", { checked: true }, "French"),
    radio("rg15", { className: "is-focus" }, "Arabic"),
    radio("rg16", { disabled: true }, "English"),
    radio("rg17", { checked: true, disabled: true }, "English"),
  ],
  exceptions: [
    {
      index: 6,
      reason:
        "the preview puts aria-invalid on a radio input, which ARIA does not support there (lint: jsx-a11y/role-supports-aria-props); the component marks the choice with the stylesheet's is-invalid class instead",
      allow: ["label.dn-radio"],
    },
  ],
};
