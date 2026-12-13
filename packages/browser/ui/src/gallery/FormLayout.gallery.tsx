import type { Gallery } from "./types";
import Button from "../components/Button";
import { Form, FormActions, FormBody, FormHeader, FormRow, FormSection, FormTip } from "../components/FormLayout";
import { CheckboxField } from "../components/forms/Checkbox/CheckboxField";
import { describedBy, Field, Fields } from "../components/forms/Field";
import { TextField } from "../components/forms/Input/TextField";
import { Switch } from "../components/forms/Switch";

const ignore = () => {};

type Patient = { name?: string; birth?: string; phone?: string; email?: string };

const text = (
  id: string,
  label: string,
  o: {
    type?: "text" | "tel" | "email" | "number";
    value?: string;
    placeholder?: string;
    help?: string;
    required?: boolean;
    optional?: boolean;
    icon?: "mail";
    inputMode?: "tel";
  } = {},
) => (
  <Field id={id} label={label} required={o.required} optional={o.optional} help={o.help}>
    <TextField
      id={id}
      type={o.type}
      icon={o.icon}
      value={o.value}
      onChange={o.value === undefined ? undefined : ignore}
      placeholder={o.placeholder}
      inputMode={o.inputMode}
      aria-describedby={describedBy(id, { help: o.help })}
      aria-required={o.required || undefined}
    />
  </Field>
);

const patientForm = (prefix: string, title: string, p: Patient = {}) => (
  <Form titleId={`${prefix}-t`}>
    <FormHeader title={title} titleId={`${prefix}-t`} />
    <FormBody>
      <FormSection title="Details" titleId={`${prefix}-s1`}>
        <Fields>
          {text(`${prefix}-n`, "Full name", {
            value: p.name,
            placeholder: p.name ? undefined : "Leila Trabelsi",
            help: "Enter the patient's complete legal name",
            required: true,
          })}
          <FormRow>
            {text(`${prefix}-b`, "Birth date", { value: p.birth, placeholder: "DD/MM/YYYY" })}
            {text(`${prefix}-p`, "Phone number", {
              type: "tel",
              value: p.phone,
              placeholder: p.phone ? undefined : "21234567",
              help: "The 8 digits, without +216",
              inputMode: "tel",
            })}
          </FormRow>
        </Fields>
      </FormSection>
      <FormSection title="Contact information" titleId={`${prefix}-s2`}>
        <Fields>
          {text(`${prefix}-e`, "Email address", {
            type: "email",
            icon: "mail",
            value: p.email,
            placeholder: "Enter your email address",
            help: "Optional: used for appointment notifications",
            optional: true,
          })}
        </Fields>
      </FormSection>
    </FormBody>
    <FormActions>
      <Button type="button" variant="secondary">
        Cancel
      </Button>
      <Button type="button">Save patient</Button>
    </FormActions>
  </Form>
);

const leila: Patient = {
  name: "Leila Trabelsi",
  birth: "14/03/1988",
  phone: "21234567",
  email: "leila.trabelsi@example.test",
};

const tip = (
  <FormTip
    title="Sign-in tips:"
    items={["Use the email address associated with your account", "Password is case-sensitive"]}
  />
);

export const gallery: Gallery = {
  root: ["dn-form", "dn-form__tip"],
  items: [
    patientForm("fa", "Add patient"),
    // Phone form
    patientForm("fp", "Add patient"),
    // Edit patient
    patientForm("fe", "Edit patient", leila),
    tip,
    // No card, inside a dialog
    <Form plain aria-label="Link patient" noValidate={false}>
      <Fields>
        {text("fn-1", "Full name", { value: "Nadia Ferchichi", required: true })}
        {text("fn-2", "Phone number", { type: "tel", value: "52123456" })}
      </Fields>
    </Form>,
    // Short settings form
    <Form titleId="fs-t">
      <FormHeader title="Booking settings" titleId="fs-t" />
      <Fields>
        <Switch label="Online booking" checked />
        <FormRow>
          {text("fs-h", "Booking horizon (days)", { type: "number", value: "60" })}
          {text("fs-m", "Minimum notice (minutes)", { type: "number", value: "120" })}
        </FormRow>
        {text("fs-c", "Cancellation deadline (hours)", {
          type: "number",
          value: "24",
          help: "Patients can cancel online until this long before the visit.",
        })}
        <CheckboxField
          label="Listed in the doctor search"
          help="Patients can find your public profile by name, city and speciality."
          checked
          onChange={ignore}
        />
      </Fields>
      <FormActions>
        <Button type="button">Save settings</Button>
      </FormActions>
    </Form>,
    // Dark theme
    patientForm("fd", "Edit patient", leila),
    tip,
  ],
};
