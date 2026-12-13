import type { Gallery } from "./types";
import { describedBy, Field, Fields } from "../components/forms/Field";
import { TextField } from "../components/forms/Input/TextField";
import { characterCount, TextareaField } from "../components/forms/Textarea/TextareaField";

// The plain parts: Field (label, help, error, count) around a plain control.

const ignore = () => {};

const fullName = (id: string, value?: string) => (
  <Field id={id} label="Full name" required help="Enter the patient's complete legal name">
    <TextField
      id={id}
      placeholder={value ? undefined : "Leila Trabelsi"}
      value={value}
      onChange={ignore}
      aria-describedby={describedBy(id, { help: "x" })}
      aria-required
    />
  </Field>
);

const invalidEmail = (id: string, ariaRequired: boolean) => (
  <Field id={id} label="Email address" required error="Enter a valid email address">
    <TextField
      id={id}
      type="email"
      value="leila.trabelsi@example"
      onChange={ignore}
      invalid
      aria-describedby={describedBy(id, { error: "x" })}
      aria-required={ariaRequired || undefined}
    />
  </Field>
);

const optionalEmail = (id: string) => (
  <Field id={id} label="Email address" optional help="Optional: used for appointment notifications">
    <TextField
      id={id}
      type="email"
      icon="mail"
      placeholder="Enter your email address"
      aria-describedby={describedBy(id, { help: "x" })}
    />
  </Field>
);

const note = "First visit, I have a sensitive tooth.";

export const gallery: Gallery = {
  root: ["dn-field", "dn-fields"],
  items: [
    // Anatomy: required with help, plain, invalid
    fullName("fa1"),
    <Field id="fa2" label="Birth date">
      <TextField id="fa2" placeholder="DD/MM/YYYY" />
    </Field>,
    invalidEmail("fa3", true),
    // Optional
    <Field id="fo1" label="Note for the practice" optional>
      <TextareaField id="fo1" maxLength={500} placeholder="Anything the practice should know" />
    </Field>,
    optionalEmail("fo2"),
    // Help with a count
    <Field id="fm1" label="Note for the practice" optional help="Only the practice reads it." count={characterCount(note, 500)}>
      <TextareaField
        id="fm1"
        maxLength={500}
        value={note}
        onChange={ignore}
        aria-describedby={describedBy("fm1", { count: "x" })}
      />
    </Field>,
    // Fields stacked
    <Fields>
      {fullName("fs1", "Leila Trabelsi")}
      <Field id="fs2" label="Phone number" help="Tunisian number: the 8 digits, without the +216 prefix">
        <TextField
          id="fs2"
          type="tel"
          inputMode="tel"
          value="21234567"
          onChange={ignore}
          aria-describedby={describedBy("fs2", { help: "x" })}
        />
      </Field>
      {optionalEmail("fs3")}
    </Fields>,
    // Dark theme
    fullName("fd1", "Leila Trabelsi"),
    invalidEmail("fd3", false),
  ],
};
