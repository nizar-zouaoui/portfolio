"use client";
import { FormEvent, useId, useState } from "react";

import { AuthForm } from "@nizar-repo/authenticator";
import { Button, ButtonLink, describedBy, Field, Notice, PageMessage, TextField } from "@nizar-repo/ui";
import PageHead from "Components/Auth/PageHead";

import Link from "next/link";

import { forgotPassword, waitText } from "helpers/passwordReset";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_ID = "forgot-password-email";

/**
 * The forgot-password page (f02-02, f02-03): one email field, in a card
 * named by the page's heading. After it is sent, always the same message
 * (the API answers the same whether an account uses the address or not, and
 * so does this page). Too many requests from this network are answered in
 * plain words with the wait.
 */
const ForgotPassword = () => {
  const titleId = useId();
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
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
      <>
        <PageHead title="Forgot your password?" />
        <PageMessage
          icon="mail"
          headingLevel={2}
          role="status"
          title="Check your inbox"
          text={sent}
          foot={
            <>
              The link works once, for a limited time. If nothing arrives within a few minutes, check your spam
              folder or{" "}
              <button
                type="button"
                className="dn-link cursor-pointer border-0 bg-transparent p-0 underline"
                onClick={() => setSent(null)}
              >
                try again
              </button>
              .
            </>
          }
          actions={
            <ButtonLink as={Link} href="/login">
              Back to sign in
            </ButtonLink>
          }
        />
      </>
    );

  return (
    <>
      <PageHead
        id={titleId}
        title="Forgot your password?"
        sub="Enter the email address of your account. If an account uses it, we send a link to choose a new password."
      />
      <AuthForm
        titleId={titleId}
        onSubmit={onSubmit}
        submit={
          // While working it is a plain button: Enter does not send the form twice.
          <Button type={busy ? "button" : "submit"} size="lg" full loading={busy} loadingLabel="Sending...">
            Send me a reset link
          </Button>
        }
        footer={<Link href="/login">Back to sign in</Link>}
      >
        {formError && (
          <Notice role="alert" tone="error">
            {formError}
          </Notice>
        )}
        <Field id={EMAIL_ID} label="Email address" required error={fieldError}>
          <TextField
            id={EMAIL_ID}
            name="email"
            type="email"
            icon="mail"
            placeholder="Enter your email address"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setFieldError(null);
            }}
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            invalid={Boolean(fieldError)}
            aria-required="true"
            aria-describedby={describedBy(EMAIL_ID, { error: fieldError })}
          />
        </Field>
      </AuthForm>
    </>
  );
};

export default ForgotPassword;
