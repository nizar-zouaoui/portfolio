"use client";
import { FormEvent, useState } from "react";

import { Button } from "@nizar-repo/ui";
import ResendLink from "Components/EmailConfirmation/ResendLink";

import { cancelEmailChange, requestEmailChange } from "helpers/emailConfirmation";
import { Profile } from "helpers/profile";

type Props = {
  profile: Profile;
  /** Reloads the profile after a change (a new pending address, a cancel). */
  onChanged: () => Promise<void> | void;
};

const inputClass =
  "w-full rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-zinc-800 px-4 py-2 text-gray-900 dark:text-white";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = { email?: string; currentPassword?: string };

/**
 * The account's email address: whether it is confirmed, a pending new
 * address (with "send again" and "cancel"), and the form to ask for a new
 * one. A new address needs the current password and only replaces the old
 * one once the link sent to it is used; until then the account signs in
 * with its current address.
 */
const EmailSettings = ({ profile, onChanged }: Props) => {
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setStatus(null);
    setFormError(null);
    const found: Errors = {};
    const wanted = email.trim();
    if (!EMAIL_PATTERN.test(wanted)) found.email = "Enter a valid email address";
    else if (wanted.toLowerCase() === profile.email.toLowerCase())
      found.email = "This is already your email address";
    if (!currentPassword) found.currentPassword = "Enter your current password";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    const result = await requestEmailChange(wanted, currentPassword);
    setBusy(false);
    setCurrentPassword("");
    if (!result.ok) {
      if (result.status === 403) setErrors({ currentPassword: result.message });
      else if (result.fields.email) setErrors({ email: result.message || result.fields.email });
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
    setBusy(true);
    const result = await cancelEmailChange();
    setBusy(false);
    if (!result.ok) {
      setFormError(result.message);
      return;
    }
    setStatus("The change of address was cancelled.");
    await onChanged();
  };

  return (
    <section aria-labelledby="email-heading" className="unified-card p-6 space-y-6">
      <h2 id="email-heading" className="text-lg font-semibold text-gray-900 dark:text-white">
        Email address
      </h2>

      <div className="space-y-2">
        <p className="text-gray-900 dark:text-white">
          <span>{profile.email}</span>{" "}
          <span
            className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${
              profile.emailConfirmed
                ? "bg-success-100 text-success-800 dark:bg-success-900 dark:text-success-200"
                : "bg-warning-100 text-warning-800 dark:bg-warning-900 dark:text-warning-200"
            }`}
          >
            {profile.emailConfirmed ? "Confirmed" : "Not confirmed"}
          </span>
        </p>
        {!profile.emailConfirmed && <ResendLink />}
      </div>

      {profile.pendingEmail && (
        <div className="space-y-3 rounded-lg border border-warning-300 dark:border-warning-700 p-4">
          <p className="text-gray-900 dark:text-white">
            Waiting for confirmation: <strong>{profile.pendingEmail}</strong>
          </p>
          <p className="text-sm text-gray-700 dark:text-gray-300">
            The change takes effect once you open the link we sent to this address. Until then, you
            sign in with {profile.email}.
          </p>
          <div className="flex flex-wrap items-start gap-3">
            <ResendLink purpose="email-change" label="Send again" />
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void cancel()}>
              Cancel the change
            </Button>
          </div>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="space-y-4" aria-label="Change your email address">
        <h3 className="font-medium text-gray-900 dark:text-white">Change your email address</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400">
          We send a link to the new address. The change takes effect once you open it; until then you
          keep signing in with your current address, and we let it know about the request.
        </p>
        <div className="space-y-1">
          <label htmlFor="new-email" className="block text-sm font-medium text-gray-800 dark:text-gray-200">
            New email address
          </label>
          <input
            id="new-email"
            type="email"
            autoComplete="email"
            className={inputClass}
            value={email}
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "new-email-error" : undefined}
            onChange={(event) => setEmail(event.target.value)}
          />
          {errors.email && (
            <p id="new-email-error" className="text-sm text-error-600 dark:text-error-400">
              {errors.email}
            </p>
          )}
        </div>
        <div className="space-y-1">
          <label
            htmlFor="current-password"
            className="block text-sm font-medium text-gray-800 dark:text-gray-200"
          >
            Current password
          </label>
          <input
            id="current-password"
            type="password"
            autoComplete="current-password"
            className={inputClass}
            value={currentPassword}
            aria-invalid={errors.currentPassword ? true : undefined}
            aria-describedby={errors.currentPassword ? "current-password-error" : undefined}
            onChange={(event) => setCurrentPassword(event.target.value)}
          />
          {errors.currentPassword && (
            <p id="current-password-error" className="text-sm text-error-600 dark:text-error-400">
              {errors.currentPassword}
            </p>
          )}
        </div>
        {formError && (
          <p role="alert" className="text-sm text-error-600 dark:text-error-400">
            {formError}
          </p>
        )}
        <p role="status" className="text-sm text-success-700 dark:text-success-300">
          {status ?? ""}
        </p>
        <Button type="submit" variant={busy ? "outline" : "primary"} disabled={busy}>
          {busy ? "Sending..." : "Change email address"}
        </Button>
      </form>
    </section>
  );
};

export default EmailSettings;
