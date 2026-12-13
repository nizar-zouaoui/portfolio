"use client";
import { ReactNode, useId, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";

import { Button, Form, FormActions, FormBody, FormHeader, Notice } from "@nizar-repo/ui";
import ConfirmEmailPrompt from "Components/EmailConfirmation/ConfirmEmailPrompt";

import { sendApplication } from "helpers/applicationClient";
import { applicationFieldError, ApplicationInput, toApplicationBody } from "helpers/applications";
import { isNotConfirmedFailure } from "helpers/emailConfirmation";

import PracticeFields from "./PracticeFields";

type Props = {
  /** Pre-filled values (a failed send, or a rejected application). */
  initialValues: ApplicationInput;
  /** Called once the practices API accepted the application. */
  onSent: () => void;
  /** The card's title: "Apply as a dentist", or "Apply again" after a rejection. */
  title?: string;
  /** The line under the title. */
  description?: ReactNode;
  /** What the page says above the fields (the unconfirmed address, a kept draft). */
  notices?: ReactNode;
  submitLabel?: string;
  /**
   * Whether the answer to an unconfirmed address offers a new link (default);
   * not where the shell's warning bar already offers it.
   */
  resendInPrompt?: boolean;
};

/**
 * The application form (`dn-form`, f06-01): the practice details, the
 * server's refusal above them (a Notice), and the send button.
 */
const ApplicationForm = ({
  initialValues,
  onSent,
  title = "Apply as a dentist",
  description,
  notices,
  submitLabel = "Send application",
  resendInPrompt = true,
}: Props) => {
  const titleId = useId();
  const formMethods = useForm<ApplicationInput>({ defaultValues: initialValues });
  const [error, setError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const busy = formMethods.formState.isSubmitting;

  const onSubmit = formMethods.handleSubmit(async (values) => {
    setError(null);
    setNeedsConfirmation(false);
    // A 403 for an unconfirmed address is retried once after a renewal by
    // helpers/sessionFetch, in case it was confirmed meanwhile.
    const result = await sendApplication(toApplicationBody(values));
    if (result.ok) {
      onSent();
      return;
    }
    if (isNotConfirmedFailure(result)) {
      setNeedsConfirmation(true);
      return;
    }
    // A 422 naming the form's fields: each sentence under its field (f06-01b, F8).
    const known = result.status === 422 ? (result.fields ?? []).map(applicationFieldError) : [];
    if (known.length > 0 && known.every(Boolean)) {
      known.forEach((field, index) => {
        if (field) formMethods.setError(field.name, { type: "server", message: field.message }, { shouldFocus: index === 0 });
      });
      return;
    }
    setError(result.message);
  });

  return (
    <FormProvider {...formMethods}>
      <Form titleId={titleId} onSubmit={onSubmit}>
        <FormHeader title={title} titleId={titleId} description={description} />
        <FormBody>
          {notices}
          {needsConfirmation && <ConfirmEmailPrompt action="apply" resend={resendInPrompt} />}
          {error && (
            <Notice role="alert" tone="error">
              {error}
            </Notice>
          )}
          <PracticeFields />
        </FormBody>
        <FormActions>
          {/* While working it is a plain button: Enter does not send the form twice. */}
          <Button type={busy ? "button" : "submit"} loading={busy} loadingLabel="Sending...">
            {submitLabel}
          </Button>
        </FormActions>
      </Form>
    </FormProvider>
  );
};

export default ApplicationForm;
