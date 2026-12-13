import type { HTMLInputTypeAttribute } from "react";

import { GalleryForm } from "./harness";
import type { Gallery } from "./types";
import Input from "../components/forms/Input";
import type { IconName } from "../components/Icon";

type Options = {
  type?: HTMLInputTypeAttribute;
  value?: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  help?: string;
  box?: string;
  disabled?: boolean;
  readOnly?: boolean;
  autoComplete?: string;
  inputMode?: "tel";
  min?: number;
  step?: number;
  icon?: IconName;
  rightIcon?: IconName;
  size?: "lg";
  shown?: boolean;
};

/** One field of a react-hook-form form, in the state the preview shows. */
const field = (label: string, o: Options = {}) => (
  <GalleryForm<{ value: string }>
    defaultValues={{ value: o.value ?? "" }}
    errors={o.error ? { value: { type: "validate", message: o.error } } : undefined}
  >
    {(control) => (
      <Input
        name="value"
        control={control}
        label={label}
        type={o.type}
        placeholder={o.placeholder}
        rules={o.required ? { required: "Required" } : undefined}
        help={o.help}
        boxClassName={o.box}
        disabled={o.disabled}
        readOnly={o.readOnly}
        autoComplete={o.autoComplete}
        inputMode={o.inputMode}
        min={o.min}
        step={o.step}
        icon={o.icon}
        rightIcon={o.rightIcon}
        size={o.size}
        defaultShown={o.shown}
      />
    )}
  </GalleryForm>
);

const password = (o: Options = {}) =>
  field("Password", { type: "password", value: "correct-horse-7", icon: "lock", ...o });

export const gallery: Gallery = {
  root: "dn-field",
  items: [
    // States
    field("City", { placeholder: "Tunis" }),
    field("City", { placeholder: "Tunis", box: "is-hover" }),
    field("Full name", { value: "Leila Tra", required: true, box: "is-focus" }),
    field("Practice name", { value: "Clinique Dentaire du Lac" }),
    field("Email address", {
      type: "email",
      value: "leila.trabelsi@example",
      required: true,
      error: "Enter a valid email address",
    }),
    field("Email address", { type: "email", value: "nadia.ferchichi@example.test", disabled: true }),
    field("Username", { value: "dr.benSalah", readOnly: true }),
    // Types
    field("Full name", { value: "Leila Trabelsi", autoComplete: "name" }),
    field("Email address", { type: "email", placeholder: "Enter your email address", autoComplete: "email" }),
    field("Phone number", {
      type: "tel",
      value: "21234567",
      inputMode: "tel",
      help: "Tunisian number: the 8 digits, without the +216 prefix",
    }),
    field("Procedure cost", {
      type: "number",
      value: "40",
      min: 0,
      step: 1,
      help: "Standard price for this procedure (can be adjusted per patient)",
    }),
    field("Birth date", { type: "date", value: "1990-04-17" }),
    // Icons
    field("Email address", { type: "email", placeholder: "Enter your email address", icon: "mail" }),
    field("Phone number", { type: "tel", value: "21234567", icon: "phone" }),
    field("City", { value: "Tunis", rightIcon: "map-pin" }),
    // Password
    password({ autoComplete: "current-password" }),
    password({ autoComplete: "current-password", shown: true }),
    password({ box: "is-focus" }),
    // Sizes
    field("Phone number", { type: "tel", value: "21234567" }),
    field("Phone number", { type: "tel", value: "21234567", size: "lg" }),
    // Dark theme
    field("City", { placeholder: "Tunis" }),
    field("Full name", { value: "Leila Tra", box: "is-focus" }),
    field("Email address", { type: "email", value: "leila.trabelsi@example", error: "Enter a valid email address" }),
    field("Email address", { type: "email", value: "nadia.ferchichi@example.test", disabled: true }),
    password(),
    field("Username", { value: "dr.benSalah", readOnly: true }),
  ],
};
