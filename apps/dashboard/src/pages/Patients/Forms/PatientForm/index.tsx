import React from "react";
import { FormProvider } from "react-hook-form";

import { Button, IBasicForm, Input } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";

import { isValidNumber } from "libphonenumber-js";

import usePatientForm, { AddPatientType } from "./usePatientForm";

type IPatientFormProps = IBasicForm<AddPatientType>;

const PatientForm: React.FC<IPatientFormProps> = ({
  defaultValues,
  onSubmit,
  loading,
}) => {
  const { formMethods, handleSubmit } = usePatientForm({
    defaultValues,
    onSubmit,
  });

  return (
    <FormProvider {...formMethods}>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="unified-form-container"
      >
        {/* Form Fields Grid */}
        <div className="grid gap-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="md:col-span-2">
              <Input
                control={formMethods.control}
                name="fullName"
                defaultValue=""
                label="Full name"
                placeholder="Enter patient's full name"
                autoComplete="name"
                size="lg"
                rules={{
                  required: "Full name is required",
                  minLength: {
                    value: 2,
                    message: "Name must be at least 2 characters",
                  },
                }}
                helpText="Enter the patient's complete legal name"
              />
            </div>

            <div>
              <Input
                control={formMethods.control}
                name="birthDate"
                label="Birth date"
                placeholder="Select birth date"
                autoComplete="bday"
                type="date"
                size="lg"
                rules={{
                  required: "Birth date is required",
                  validate: (value) => {
                    if (!value) return true; // "required" reports an empty value
                    const birthDate = new Date(value as string);
                    const today = new Date();
                    const age = today.getFullYear() - birthDate.getFullYear();
                    if (age > 150) return "Please enter a valid birth date";
                    if (birthDate > today)
                      return "Birth date cannot be in the future";
                    return true;
                  },
                }}
              />
            </div>

            <div>
              <Input
                control={formMethods.control}
                name="phoneNumber"
                defaultValue=""
                label="Phone number"
                placeholder="Enter phone number"
                autoComplete="tel"
                type="tel"
                size="lg"
                rules={{
                  required: "Phone number is required",
                  validate: (value) =>
                    isValidNumber(`+216-${value}`) ||
                    "Please enter a valid phone number",
                }}
                helpText="Tunisian number: the 8 digits, without the +216 prefix"
              />
            </div>

            <div className="md:col-span-2">
              <Input
                control={formMethods.control}
                name="email"
                label="Email address"
                placeholder="Enter email address"
                autoComplete="email"
                type="email"
                size="lg"
                rules={{
                  pattern: {
                    value:
                      /^[A-Z0-9._%+-]+@[A-Z0-9-]+(\.[A-Z0-9-]+)*\.[A-Z]{2,}$/i,
                    message: "Please enter a valid email address",
                  },
                }}
                helpText="Optional: Used for appointment notifications"
              />
            </div>
          </div>
        </div>

        {/* Form Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-6 border-t border-neutral-200 dark:border-neutral-700 mt-8">
          <Button
            type="button"
            variant="outline"
            onClick={() => formMethods.reset()}
            className="w-full sm:w-auto"
          >
            Reset form
          </Button>
          <Button
            type="submit"
            variant={loading ? "disabled" : "primary"}
            loading={loading}
            disabled={loading}
            className="w-full sm:w-auto min-w-32"
            leftIcon={!loading && <Icons.Save className="w-4 h-4" />}
          >
            {loading ? "Saving..." : "Save patient"}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
};

export default PatientForm;
