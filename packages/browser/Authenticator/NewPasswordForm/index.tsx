"use client";

import React from "react";
import { FormProvider, SubmitHandler, useForm } from "react-hook-form";

import { Button, Fields, Icon, Input } from "@nizar-repo/ui";

import AuthForm, { type AuthTips } from "../AuthForm";
import useCallerFieldErrors, { type CallerFieldErrors } from "../AuthForm/useCallerFieldErrors";
import { NEW_PASSWORD_RULES, repeatPasswordRules } from "../passwordRules";

export type NewPasswordValues = { password: string; verifyPassword: string };

interface INewPasswordForm {
  /** Called with both fields once they follow the rules and match. */
  onSubmit: SubmitHandler<NewPasswordValues>;
  loading?: boolean;
  /** The submit button's text. */
  submitLabel?: string;
  /** The words of the submit while saving (default "Saving..."). */
  loadingLabel?: string;
  /**
   * The form's message line above the fields: what the server refused
   * ("Password must be at least 8 characters long").
   */
  error?: React.ReactNode;
  /** Errors of the fields from the server's answer; `true` marks a field without a sentence. */
  fieldErrors?: CallerFieldErrors<keyof NewPasswordValues>;
  /** The card's title (default "Choose a new password"). */
  title?: React.ReactNode;
  /** The line under the title ("Once it is saved, every device ... is signed out ..."). */
  description?: React.ReactNode;
  /** A tip box under the submit, such as the password's rules. */
  tips?: AuthTips;
  /**
   * Only the fields and the submit, without the card (a page that draws its
   * own card and title).
   */
  bare?: boolean;
  className?: string;
}

/**
 * The new-password card (AuthForm): a new password and its repeat, with the
 * same rules and messages as the sign-up form (passwordRules). Nothing is
 * sent until the form is submitted with valid values. Used by the password
 * reset page.
 */
const NewPasswordForm: React.FC<INewPasswordForm> = ({
  onSubmit,
  loading = false,
  submitLabel = "Set new password",
  loadingLabel = "Saving...",
  error,
  fieldErrors,
  title = "Choose a new password",
  description,
  tips,
  bare = false,
  className,
}) => {
  const formMethods = useForm<NewPasswordValues>();
  const busy = loading || formMethods.formState.isSubmitting;
  const submit = formMethods.handleSubmit((values, event) => onSubmit(values, event));
  const caller = useCallerFieldErrors(fieldErrors, (name) => formMethods.setFocus(name));

  const fields = (
    <>
      <Input
        control={formMethods.control}
        name="password"
        label="New password"
        icon="lock"
        error={caller.errorOf("password")}
        invalid={caller.invalidOf("password")}
        onChange={() => {
          caller.edit("password");
          // Re-check the repeat against the new value once it was typed.
          if (formMethods.getValues("verifyPassword")) formMethods.trigger("verifyPassword");
        }}
        defaultValue=""
        autoComplete="new-password"
        type="password"
        rules={NEW_PASSWORD_RULES}
      />
      <Input
        control={formMethods.control}
        name="verifyPassword"
        label="Repeat new password"
        icon="lock"
        error={caller.errorOf("verifyPassword")}
        invalid={caller.invalidOf("verifyPassword")}
        onChange={() => caller.edit("verifyPassword")}
        defaultValue=""
        autoComplete="new-password"
        type="password"
        rules={repeatPasswordRules(() => formMethods.getValues("password"))}
      />
    </>
  );
  const button = (
    // While working it is a plain button: Enter does not send the form twice.
    <Button type={busy ? "button" : "submit"} size="lg" full loading={busy} loadingLabel={loadingLabel}>
      {submitLabel}
    </Button>
  );

  return (
    <FormProvider {...formMethods}>
      {bare ? (
        <form onSubmit={submit} noValidate className={["dn-auth__body", className].filter(Boolean).join(" ")}>
          {error && (
            <p className="dn-auth__error" role="alert">
              <Icon name="alert" />
              <span>{error}</span>
            </p>
          )}
          <Fields>{fields}</Fields>
          {button}
        </form>
      ) : (
        <AuthForm
          onSubmit={submit}
          icon="lock"
          title={title}
          description={description}
          error={error}
          className={className}
          submit={button}
          tips={tips}
        >
          {fields}
        </AuthForm>
      )}
    </FormProvider>
  );
};

export default NewPasswordForm;
