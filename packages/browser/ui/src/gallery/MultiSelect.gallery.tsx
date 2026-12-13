import type { Gallery } from "./types";
import { MultiSelectField } from "../components/forms/MultiSelect";

const ignore = () => {};

const STATUSES = ["Booked", "Completed", "Cancelled", "No-show"].map((label) => ({ value: label, label }));

const statuses = (
  value: string[],
  o: {
    box?: string;
    error?: string;
    disabled?: boolean;
    open?: boolean;
    optionStates?: Record<string, string>;
  } = {},
) => (
  <MultiSelectField
    label="Status"
    placeholder="Select statuses"
    options={STATUSES}
    value={value}
    onChange={ignore}
    boxClassName={o.box}
    error={o.error}
    disabled={o.disabled}
    defaultOpen={o.open}
    optionStates={o.optionStates}
  />
);

/** The remove buttons of a disabled multi-select are disabled too (see the exception). */
const DISABLED_TAGS = ["div.dn-field > div.dn-multiselect[0] > div.dn-multiselect__box[0] > span.dn-multiselect__tag"];

export const gallery: Gallery = {
  root: "dn-field",
  items: [
    // States
    statuses([]),
    statuses(["Booked", "No-show"]),
    statuses(["Booked"], { box: "is-hover" }),
    statuses(["Booked", "No-show"], { box: "is-focus" }),
    statuses([], { error: "Choose at least one status" }),
    statuses(["Booked", "Completed"], { disabled: true }),
    statuses(["Booked", "Completed", "No-show", "Cancelled"]),
    // Open
    statuses(["Booked", "Completed"], { open: true, optionStates: { "No-show": "is-focus" } }),
    statuses([], { open: true, optionStates: { Completed: "is-hover" } }),
    // Dark theme
    statuses(["Booked", "No-show"]),
    statuses([]),
    statuses([], { error: "Choose at least one status" }),
    statuses(["Booked"], { disabled: true }),
    statuses(["Booked", "Completed"], { open: true, optionStates: { "No-show": "is-focus" } }),
  ],
  exceptions: [5, 12].map((index) => ({
    index,
    reason:
      "the preview leaves the remove buttons of a disabled multi-select enabled; the component disables them, as its trigger",
    allow: DISABLED_TAGS,
  })),
};
