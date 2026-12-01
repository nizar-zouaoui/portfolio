"use client";
import { FormEvent, useState } from "react";

import { Button } from "@nizar-repo/ui";

import { forgotPassword, waitText } from "helpers/passwordReset";

const inputClass =
  "w-full rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-zinc-800 px-4 py-2 text-gray-900 dark:text-white";

const linkClass = "text-primary-600 dark:text-primary-400 font-medium";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The forgot-password form: one email field. After it is sent, always the
 * same message (the API answers the same whether an account uses the
 * address or not, and so does this page). Too many requests from this
 * network are answered in plain words with the wait.
 */
const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const wanted = email.trim();
    if (!EMAIL_PATTERN.test(wanted)) {
      setFieldError("Enter a valid email address");
      return;
    }
    setFieldError(null);
    setBusy(true);
    const result = await forgotPassword(wanted);
    setBusy(false);
    if (result.ok) {
      setSent(result.value.message);
      return;
    }
    if (result.status === 429)
      setFormError(
        `Too many requests from your network for now. Please try again ${waitText(result.retryAfterSeconds)}.`
      );
    else if (result.fields.email) setFieldError("Enter a valid email address");
    else setFormError(result.message);
  };

  if (sent)
    return (
      <section className="unified-card p-8 space-y-4">
        <div role="status">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Check your inbox</h2>
        </div>
        <p className="text-gray-700 dark:text-gray-300">{sent}</p>
        <p className="text-gray-700 dark:text-gray-300">
          The link works once, for a limited time. If nothing arrives within a few minutes, check
          your spam folder or{" "}
          <button type="button" className={linkClass} onClick={() => setSent(null)}>
            try again
          </button>
          .
        </p>
        <a href="/login" className={linkClass}>
          Back to sign in
        </a>
      </section>
    );

  return (
    <section className="unified-card p-8 space-y-4">
      <p className="text-gray-700 dark:text-gray-300">
        Enter the email address of your account. If an account uses it, we send a link to choose a
        new password.
      </p>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="space-y-1">
          <label htmlFor="forgot-password-email" className="block font-medium text-gray-900 dark:text-white">
            Email Address
          </label>
          <input
            id="forgot-password-email"
            name="email"
            type="email"
            className={inputClass}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? "forgot-password-email-error" : undefined}
          />
          {fieldError && (
            <p id="forgot-password-email-error" className="text-sm text-error-700 dark:text-error-300">
              {fieldError}
            </p>
          )}
        </div>
        {formError && (
          <p role="alert" className="text-sm text-error-700 dark:text-error-300">
            {formError}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={busy} className="w-full">
          {busy ? "Sending..." : "Send me a reset link"}
        </Button>
      </form>
      <a href="/login" className={linkClass}>
        Back to sign in
      </a>
    </section>
  );
};

export default ForgotPassword;
