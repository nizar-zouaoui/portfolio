"use client";
import { useId } from "react";
import { useFormContext } from "react-hook-form";

import { Fields, FormRow, FormSection, Input } from "@nizar-repo/ui";

import {
  APPLICATION_LIMITS,
  ApplicationInput,
  PHONE_NUMBER_PATTERN,
} from "helpers/applications";

const PHONE_MESSAGE = "Enter a phone number: 3 to 30 digits, spaces and + ( ) - .";

const required = (label: string) => (value: unknown) =>
  String(value ?? "").trim().length > 0 || `${label} is required`;

const maxLength = (label: string, value: number) => ({
  value,
  message: `${label} must not exceed ${value} characters`,
});

/**
 * The practice details of a doctor application, with the practices API's
 * rules: practice name, city, phone and licence number are required (the
 * star). Used inside a react-hook-form FormProvider: in the sign-up form as
 * the section "Your practice", in the application form as its fields.
 */
const PracticeFields = ({ section = false }: { section?: boolean }) => {
  const { control } = useFormContext<ApplicationInput>();
  const titleId = useId();
  const fields = (
    <Fields>
      <Input
        control={control}
        name="practiceName"
        label="Practice name"
        defaultValue=""
        autoComplete="organization"
        rules={{
          required: "Practice name is required",
          validate: required("Practice name"),
          maxLength: maxLength("Practice name", APPLICATION_LIMITS.practiceName),
        }}
      />
      <Input
        control={control}
        name="address.street"
        label="Street"
        defaultValue=""
        autoComplete="street-address"
        rules={{ maxLength: maxLength("Street", APPLICATION_LIMITS.addressPart) }}
      />
      <FormRow>
        <Input
          control={control}
          name="address.postalCode"
          label="Postal code"
          defaultValue=""
          autoComplete="postal-code"
          rules={{ maxLength: maxLength("Postal code", APPLICATION_LIMITS.addressPart) }}
        />
        <Input
          control={control}
          name="address.city"
          label="City"
          defaultValue=""
          autoComplete="address-level2"
          rules={{
            required: "City is required",
            validate: required("City"),
            maxLength: maxLength("City", APPLICATION_LIMITS.addressPart),
          }}
        />
      </FormRow>
      <Input
        control={control}
        name="address.country"
        label="Country"
        defaultValue=""
        autoComplete="country-name"
        rules={{ maxLength: maxLength("Country", APPLICATION_LIMITS.addressPart) }}
      />
      <Input
        control={control}
        name="phoneNumber"
        label="Phone number"
        type="tel"
        defaultValue=""
        autoComplete="tel"
        help="The practice's number: digits, spaces and + ( ) - ."
        rules={{
          required: PHONE_MESSAGE,
          validate: (value) => PHONE_NUMBER_PATTERN.test(String(value ?? "").trim()) || PHONE_MESSAGE,
        }}
      />
      <Input
        control={control}
        name="licenceNumber"
        label="Licence number"
        defaultValue=""
        help="Your licence to practise dentistry, as it appears on your registration"
        rules={{
          required: "Licence number is required",
          validate: required("Licence number"),
          maxLength: maxLength("Licence number", APPLICATION_LIMITS.licenceNumber),
        }}
      />
    </Fields>
  );
  if (!section) return fields;
  return (
    <FormSection title="Your practice" titleId={titleId}>
      {fields}
    </FormSection>
  );
};

export default PracticeFields;
