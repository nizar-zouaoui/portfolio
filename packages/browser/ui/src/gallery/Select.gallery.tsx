import { GalleryForm } from "./harness";
import type { Gallery } from "./types";
import Select from "../components/forms/Select";

const words = (...labels: string[]) => labels.map((label) => ({ value: label, label }));

const DURATIONS = words("15 minutes", "30 minutes", "45 minutes", "1 hour", "1 hour 30 minutes");
const STATUSES = words("Booked", "Completed", "Cancelled", "No-show");
const PAYMENTS = words("Paid", "Pending", "Free");

type Options = {
  value?: string;
  placeholder?: string;
  required?: boolean;
  error?: string;
  help?: string;
  box?: string;
  disabled?: boolean;
  size?: "lg";
};

const select = (label: string, options: { value: string; label: string }[], o: Options = {}) => (
  <GalleryForm<{ value: string }>
    defaultValues={{ value: o.value ?? "" }}
    errors={o.error ? { value: { type: "required", message: o.error } } : undefined}
  >
    {(control) => (
      <Select
        name="value"
        control={control}
        label={label}
        options={options}
        placeholder={o.placeholder}
        rules={o.required ? { required: "Required" } : undefined}
        help={o.help}
        boxClassName={o.box}
        disabled={o.disabled}
        size={o.size}
      />
    )}
  </GalleryForm>
);

export const gallery: Gallery = {
  root: "dn-field",
  items: [
    // States
    select("Duration", DURATIONS, { value: "30 minutes" }),
    select("Medical act 1", words("Check-up and cleaning", "Filling", "Root canal treatment"), {
      placeholder: "Select medical act",
    }),
    select("Duration", DURATIONS, { value: "30 minutes", box: "is-hover" }),
    select("Duration", DURATIONS, { value: "30 minutes", box: "is-focus" }),
    select("Status", STATUSES, {
      placeholder: "Choose a status",
      required: true,
      error: "Choose a status",
    }),
    select("Payment status", PAYMENTS, { value: "Paid", disabled: true }),
    // In use
    select("Status", STATUSES, { value: "Booked" }),
    select("Payment status", PAYMENTS, { value: "Pending" }),
    select("Status", words("All", "Booked", "Completed", "No-show", "Cancelled"), { value: "All" }),
    select("Time zone", words("Africa/Tunis", "Europe/Berlin", "Europe/Paris"), {
      value: "Africa/Tunis",
      help: "Working hours and free times are in this time zone.",
    }),
    select("Duration", DURATIONS, { value: "1 hour", size: "lg" }),
    // Dark theme
    select("Duration", DURATIONS, { value: "30 minutes" }),
    select("Duration", DURATIONS, { value: "30 minutes", box: "is-focus" }),
    select("Status", STATUSES, { placeholder: "Choose a status", error: "Choose a status" }),
    select("Payment status", PAYMENTS, { value: "Paid", disabled: true }),
  ],
};
