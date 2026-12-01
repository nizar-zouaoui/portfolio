"use client";
import { useFormContext } from "react-hook-form";

import { Input } from "@nizar-repo/ui";

import {
  APPLICATION_LIMITS,
  ApplicationInput,
  PHONE_NUMBER_PATTERN,
} from "helpers/applications";

const required = (label: string) => (value: unknown) =>
  String(value ?? "").trim().length > 0 || `${label} is required`;

const maxLength = (label: string, value: number) => ({
  value,
  message: `${label} must not exceed ${value} characters`,
});

const OPTIONAL_ADDRESS_FIELDS = [
  { name: "address.street", label: "Street", autoComplete: "street-address" },
  { name: "address.postalCode", label: "Postal code", autoComplete: "postal-code" },
  { name: "address.country", label: "Country", autoComplete: "country-name" },
] as const;

/**
 * The practice details of a doctor application, with the practices API's
 * rules: practice name, city, phone and licence number are required. Used
 * inside a react-hook-form FormProvider (the sign-up form or the
 * application form).
 */
const PracticeFields = () => {
  const { control } = useFormContext<ApplicationInput>();
  return (
    <fieldset className="space-y-6">
      <legend className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
        Your practice
      </legend>
      <Input
        control={control}
        name="practiceName"
        label="Practice name"
        defaultValue=""
        autoComplete="organization"
        rules={{
          validate: required("Practice name"),
          maxLength: maxLength("Practice name", APPLICATION_LIMITS.practiceName),
        }}
      />
      <Input
        control={control}
        name="address.city"
        label="City"
        defaultValue=""
        autoComplete="address-level2"
        rules={{
          validate: required("City"),
          maxLength: maxLength("City", APPLICATION_LIMITS.addressPart),
        }}
      />
      {OPTIONAL_ADDRESS_FIELDS.map(({ name, label, autoComplete }) => (
        <Input
          key={name}
          control={control}
          name={name}
          label={label}
          defaultValue=""
          autoComplete={autoComplete}
          rules={{ maxLength: maxLength(label, APPLICATION_LIMITS.addressPart) }}
        />
      ))}
      <Input
        control={control}
        name="phoneNumber"
        label="Phone number"
        type="tel"
        defaultValue=""
        autoComplete="tel"
        helpText="The practice's number: digits, spaces and + ( ) - ."
        rules={{
          validate: (value) =>
            PHONE_NUMBER_PATTERN.test(String(value ?? "").trim()) ||
            "Enter a phone number: 3 to 30 digits, spaces and + ( ) - .",
        }}
      />
      <Input
        control={control}
        name="licenceNumber"
        label="Licence number"
        defaultValue=""
        helpText="Your licence to practise dentistry, as it appears on your registration"
        rules={{
          validate: required("Licence number"),
          maxLength: maxLength("Licence number", APPLICATION_LIMITS.licenceNumber),
        }}
      />
    </fieldset>
  );
};

export default PracticeFields;
