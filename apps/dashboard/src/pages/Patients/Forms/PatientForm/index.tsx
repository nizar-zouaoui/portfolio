import React, { useId } from "react";
import { FormProvider } from "react-hook-form";
import { Link } from "react-router";

import {
  Button,
  ButtonLink,
  Fields,
  Form,
  FormActions,
  FormBody,
  FormHeader,
  FormRow,
  FormSection,
  IBasicForm,
  Input,
  useIsPhone,
} from "@nizar-repo/ui";

import { isValidNumber } from "libphonenumber-js";

import usePatientForm, { AddPatientType } from "./usePatientForm";

type IPatientFormProps = IBasicForm<AddPatientType> & {
  /** The form's title: "Patient details" (add) or the patient's name (edit). */
  title?: React.ReactNode;
  /** A message about the whole form, above the fields (the duplicate patient notice). */
  notice?: React.ReactNode;
  /** Where "Cancel" leads without saving (proposal P26): the patient list. */
  cancelHref?: string;
};

/** Text that is not a valid email address. */
const EMAIL_PATTERN = /^[A-Z0-9._%+-]+@[A-Z0-9-]+(\.[A-Z0-9-]+)*\.[A-Z]{2,}$/i;

/**
 * The patient form (boards f08-04, f08-04a, f08-04b, f08-06): a FormLayout
 * card with the sections "Details" and "Contact information", the
 * form-level notice, and "Cancel" (to the list) beside "Save patient".
 */
const PatientForm: React.FC<IPatientFormProps> = ({
  defaultValues,
  onSubmit,
  loading,
  title = "Patient details",
  notice,
  cancelHref = "/patients",
}) => {
  const { formMethods, handleSubmit } = usePatientForm({
    defaultValues,
    onSubmit,
  });
  const id = useId();
  const phone = useIsPhone();
  const size = phone ? "lg" : "md";

  return (
    <FormProvider {...formMethods}>
      <Form onSubmit={handleSubmit} titleId={`${id}-title`}>
        <FormHeader title={title} titleId={`${id}-title`} />
        {notice && <div className="mb-6">{notice}</div>}
        <FormBody>
          <FormSection title="Details" titleId={`${id}-details`}>
            <Fields>
              <Input
                control={formMethods.control}
                name="fullName"
                defaultValue=""
                label="Full name"
                placeholder="Enter patient's full name"
                autoComplete="name"
                size={size}
                rules={{
                  required: "Full name is required",
                  minLength: {
                    value: 2,
                    message: "Name must be at least 2 characters",
                  },
                }}
                help="Enter the patient's complete legal name"
              />
              <FormRow>
                <Input
                  control={formMethods.control}
                  name="birthDate"
                  label="Birth date"
                  placeholder="14 Mar 1988"
                  autoComplete="bday"
                  type="date"
                  icon="calendar"
                  size={size}
                  rules={{
                    required: "Birth date is required",
                    validate: (value) => {
                      if (!value) return true; // "required" reports an empty value
                      const birthDate = new Date(value as string);
                      if (Number.isNaN(birthDate.getTime()))
                        return "Please enter a valid birth date";
                      const today = new Date();
                      const age = today.getFullYear() - birthDate.getFullYear();
                      if (age > 150) return "Please enter a valid birth date";
                      if (birthDate > today)
                        return "Birth date cannot be in the future";
                      return true;
                    },
                  }}
                />
                <Input
                  control={formMethods.control}
                  name="phoneNumber"
                  defaultValue=""
                  label="Phone number"
                  placeholder="Enter phone number"
                  autoComplete="tel"
                  type="tel"
                  icon="phone"
                  size={size}
                  rules={{
                    required: "Phone number is required",
                    validate: (value) =>
                      isValidNumber(`+216-${value}`) ||
                      "Please enter a valid phone number",
                  }}
                  help="Tunisian number: the 8 digits, without the +216 prefix"
                />
              </FormRow>
            </Fields>
          </FormSection>
          <FormSection title="Contact information" titleId={`${id}-contact`}>
            <Fields>
              <Input
                control={formMethods.control}
                name="email"
                label="Email address"
                placeholder="Enter email address"
                autoComplete="email"
                type="email"
                icon="mail"
                optional
                size={size}
                rules={{
                  pattern: {
                    value: EMAIL_PATTERN,
                    message: "Please enter a valid email address",
                  },
                }}
                help="Optional: used for appointment notifications"
              />
            </Fields>
          </FormSection>
        </FormBody>
        <FormActions>
          <ButtonLink as={Link} to={cancelHref} variant="secondary" size={size}>
            Cancel
          </ButtonLink>
          <Button type="submit" size={size} loading={loading} loadingLabel="Saving...">
            Save patient
          </Button>
        </FormActions>
      </Form>
    </FormProvider>
  );
};

export default PatientForm;
