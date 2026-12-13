import { GalleryForm } from "./harness";
import type { Gallery } from "./types";
import Textarea from "../components/forms/Textarea";

type Options = {
  value?: string;
  placeholder?: string;
  required?: boolean;
  optional?: boolean;
  error?: string;
  help?: string;
  box?: string;
  disabled?: boolean;
  readOnly?: boolean;
  count?: boolean;
};

const notes = (label: string, o: Options = {}) => (
  <GalleryForm<{ value: string }>
    defaultValues={{ value: o.value ?? "" }}
    errors={o.error ? { value: { type: "minLength", message: o.error } } : undefined}
  >
    {(control) => (
      <Textarea
        name="value"
        control={control}
        label={label}
        placeholder={o.placeholder}
        rules={o.required ? { required: "Required" } : undefined}
        optional={o.optional}
        help={o.help}
        boxClassName={o.box}
        disabled={o.disabled}
        readOnly={o.readOnly}
        maxLength={o.count ? 500 : undefined}
        showCount={o.count}
      />
    )}
  </GalleryForm>
);

const placeholder = "Symptoms, history, treatment plan";
const sensitive = "First visit, I have a sensitive tooth.";
const practiceNote = (value: string) =>
  notes("Note for the practice", { value, optional: true, help: "Only the practice reads it.", count: true });

export const gallery: Gallery = {
  root: "dn-field",
  items: [
    // States
    notes("Appointment notes", {
      placeholder,
      required: true,
      help: "Describe the patient's condition, symptoms, or treatment plan",
    }),
    notes("Appointment notes", { placeholder, box: "is-hover" }),
    notes("Appointment notes", { value: sensitive, box: "is-focus" }),
    notes("Appointment notes", {
      value:
        "Patient reports pain on the lower left molar when drinking cold water; check the filling placed last year and plan a cleaning at the same visit.",
    }),
    notes("Appointment notes", { value: "Pain", required: true, error: "Write at least 10 characters" }),
    notes("Appointment notes", { value: "Visit moved from Monday.", disabled: true }),
    notes("Patient's note", { value: "Please call before the visit.", readOnly: true }),
    // With a count
    practiceNote(sensitive),
    practiceNote(
      "Tooth pain since Tuesday, worse with cold drinks. I would like the earliest time you have, and I can come on short notice if someone cancels. Please tell me if I should bring an earlier X-ray or any records from my previous dentist.",
    ),
    // Dark theme
    notes("Appointment notes", { placeholder }),
    notes("Appointment notes", { value: sensitive, box: "is-focus" }),
    notes("Appointment notes", { value: "Pain", error: "Write at least 10 characters" }),
    practiceNote(sensitive),
  ],
  exceptions: [
    {
      index: 8,
      reason: "the preview says 244 / 500 characters, but its text is 232 characters long: the count is computed",
      allow: ["div.dn-field > div.dn-field__meta[0] > span.dn-field__count[0]"],
    },
  ],
};
