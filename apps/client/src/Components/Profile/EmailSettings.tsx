"use client";
import { FormEvent, useId, useState } from "react";

import {
  Badge,
  Button,
  describedBy,
  Field,
  Fields,
  Form,
  FormActions,
  FormBody,
  FormHeader,
  FormSection,
  Notice,
  TextField,
  useIsPhone,
} from "@nizar-repo/ui";

import {
  cancelEmailChange,
  LinkPurpose,
  requestEmailChange,
  resendEmailLink,
} from "helpers/emailConfirmation";
import { Profile } from "helpers/profile";

type Props = {
  profile: Profile;
  /** Reloads the profile after a change (a new pending address, a cancel). */
  onChanged: () => Promise<void> | void;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const EMAIL_IN_USE = "This email address already has an account. Use another address.";

type Errors = { email?: string; currentPassword?: string };

/** A button that sends a link again, with its answer under it (`role="status"`). */
const useResend = (purpose: LinkPurpose) => {
  const [sending, setSending] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const send = async () => {
    setSending(true);
    setAnswer(null);
    const result = await resendEmailLink(purpose);
    setSending(false);
    setAnswer(result.ok ? result.value.message : result.message);
  };
  return { sending, answer, send: () => void send() };
};

/**
 * The account's email address (f05-01, f05-02): whether it is confirmed, a
 * pending new address (with "Send again" and "Cancel the change"), and the
 * form to ask for a new one. A new address needs the current password and
 * only replaces the old one once the link sent to it is used; until then the
 * account signs in with its current address.
 */
const EmailSettings = ({ profile, onChanged }: Props) => {
  const titleId = useId();
  const changeId = useId();
  const phone = useIsPhone();
  const small = phone ? "lg" : "sm";
  const confirmation = useResend("email-confirmation");
  const change = useResend("email-change");
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setStatus(null);
    setFormError(null);
    const found: Errors = {};
    const wanted = email.trim();
    if (!EMAIL_PATTERN.test(wanted)) found.email = "Enter a valid email address";
    else if (wanted.toLowerCase() === profile.email.toLowerCase())
      found.email = "This is already your email address";
    if (!currentPassword) found.currentPassword = "Enter your current password";
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(found.email ? "new-email" : "current-password")?.focus();
      return;
    }

    setBusy(true);
    const result = await requestEmailChange(wanted, currentPassword);
    setBusy(false);
    setCurrentPassword("");
    if (!result.ok) {
      if (result.status === 403) setErrors({ currentPassword: result.message });
      else if (result.status === 400 && result.fields.email) setErrors({ email: EMAIL_IN_USE });
      else if (result.fields.email) setErrors({ email: "Enter a valid email address" });
      else setFormError(result.message);
      return;
    }
    setEmail("");
    setStatus(`We sent a confirmation link to ${wanted}. Your address changes once you open it.`);
    await onChanged();
  };

  const cancel = async () => {
    setStatus(null);
    setFormError(null);
    setCancelling(true);
    const result = await cancelEmailChange();
    setCancelling(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    setStatus("The change of address was cancelled.");
    await onChanged();
  };

  return (
    <Form as="section" titleId={titleId}>
      <FormHeader title="Email address" titleId={titleId} />
      <FormBody className="gap-6">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-body font-semibold wrap-anywhere">{profile.email}</span>
            <Badge tone={profile.emailConfirmed ? "success" : "warning"}>
              {profile.emailConfirmed ? "Confirmed" : "Not confirmed"}
            </Badge>
          </div>
          {!profile.emailConfirmed && (
            <div className="flex flex-col items-start gap-2">
              <Button
                type="button"
                variant="secondary"
                size={small}
                full={phone}
                loading={confirmation.sending}
                loadingLabel="Sending..."
                onClick={confirmation.send}
              >
                Send the link again
              </Button>
              <p role="status" className="m-0 text-small text-text-muted empty:hidden">
                {confirmation.answer ?? ""}
              </p>
            </div>
          )}
        </div>

        {status && (
          <Notice role="status" tone="success">
            {status}
          </Notice>
        )}

        {profile.pendingEmail && (
          <Notice
            tone="warning"
            title={`Waiting for confirmation: ${profile.pendingEmail}`}
            actions={
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size={small}
                  loading={change.sending}
                  loadingLabel="Sending..."
                  onClick={change.send}
                >
                  Send again
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size={small}
                  loading={cancelling}
                  loadingLabel="Cancelling..."
                  onClick={() => void cancel()}
                >
                  Cancel the change
                </Button>
              </>
            }
          >
            {`The change takes effect once you open the link we sent to this address. Until then, you sign in with ${profile.email}.`}
          </Notice>
        )}
        {change.answer && (
          <p role="status" className="m-0 text-small text-text-muted">
            {change.answer}
          </p>
        )}

        {formError && (
          <Notice role="alert" tone="error">
            {formError}
          </Notice>
        )}

        <form onSubmit={onSubmit} noValidate aria-labelledby={changeId}>
          <FormSection
            title="Change your email address"
            titleId={changeId}
            description="We send a link to the new address. The change takes effect once you open it; until then you keep signing in with your current address, and we let it know about the request."
          >
            <Fields>
              <Field id="new-email" label="New email address" required error={errors.email}>
                <TextField
                  id="new-email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={email}
                  invalid={Boolean(errors.email)}
                  aria-required="true"
                  aria-describedby={describedBy("new-email", { error: errors.email })}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (errors.email) setErrors({ ...errors, email: undefined });
                  }}
                />
              </Field>
              <Field id="current-password" label="Current password" required error={errors.currentPassword}>
                <TextField
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  invalid={Boolean(errors.currentPassword)}
                  aria-required="true"
                  aria-describedby={describedBy("current-password", { error: errors.currentPassword })}
                  onChange={(event) => {
                    setCurrentPassword(event.target.value);
                    if (errors.currentPassword) setErrors({ ...errors, currentPassword: undefined });
                  }}
                />
              </Field>
            </Fields>
            <FormActions className="border-t-0 pt-0">
              {/* While working it is a plain button: Enter does not send the form twice. */}
              <Button type={busy ? "button" : "submit"} loading={busy} loadingLabel="Sending...">
                Change email address
              </Button>
            </FormActions>
          </FormSection>
        </form>
      </FormBody>
    </Form>
  );
};

export default EmailSettings;
