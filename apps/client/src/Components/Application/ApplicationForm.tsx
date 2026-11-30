"use client";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";

import { Button } from "@nizar-repo/ui";

import { sendApplication } from "helpers/applicationClient";
import { ApplicationInput, toApplicationBody } from "helpers/applications";

import PracticeFields from "./PracticeFields";

type Props = {
  /** Pre-filled values (a failed send, or a rejected application). */
  initialValues: ApplicationInput;
  /** Called once the practices API accepted the application. */
  onSent: () => void;
  submitLabel?: string;
};

/** The application form on its own, for an account that already exists. */
const ApplicationForm = ({
  initialValues,
  onSent,
  submitLabel = "Send application",
}: Props) => {
  const formMethods = useForm<ApplicationInput>({ defaultValues: initialValues });
  const [error, setError] = useState<string | null>(null);
  const busy = formMethods.formState.isSubmitting;

  const onSubmit = formMethods.handleSubmit(async (values) => {
    setError(null);
    const result = await sendApplication(toApplicationBody(values));
    if (result.ok) onSent();
    else setError(result.message);
  });

  return (
    <FormProvider {...formMethods}>
      <form onSubmit={onSubmit} noValidate className="unified-form-container w-full">
        <PracticeFields />
        <div className="space-y-4 mt-6">
          {error && (
            <p role="alert" className="text-sm text-error-600 dark:text-error-400">
              {error}
            </p>
          )}
          <Button
            type="submit"
            variant={busy ? "outline" : "primary"}
            size="lg"
            disabled={busy}
            className="w-full"
          >
            {busy ? "Sending..." : submitLabel}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
};

export default ApplicationForm;
