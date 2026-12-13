"use client";

import React from "react";
import { FormProvider } from "react-hook-form";

import { Button, IBasicForm, Input } from "@nizar-repo/ui";

import useSignUpForm from "./useSignUpForm";
import AuthForm, { type AuthTips } from "../AuthForm";
import useCallerFieldErrors, { type CallerFieldErrors } from "../AuthForm/useCallerFieldErrors";
import { NEW_PASSWORD_HELP_TEXT, NEW_PASSWORD_RULES, repeatPasswordRules } from "../passwordRules";
import { ClassicSignUpBodyType } from "../types";
import { EMAIL_PATTERN } from "../validation";

/** The sign-up card's tips, as the boards show them. */
export const SIGN_UP_TIPS: AuthTips = {
  title: "Account creation guidelines:",
  items: [
    "Choose a unique username that represents you",
    "Use a valid email address you have access to",
    "Create a strong password with mixed characters",
    "Keep your login credentials secure and private",
  ],
};

type SignUpField = "username" | "email" | "password" | "verifyPassword";

interface ISignUpForm extends IBasicForm<ClassicSignUpBodyType> {
  /**
   * More fields, shown after the account's own and submitted with them.
   * They are rendered inside the form's FormProvider, so they register
   * through `useFormContext()`; `onSubmit` then receives their values too.
   */
  children?: React.ReactNode;
  /**
   * The form's message line above the fields ("Too many attempts. Try again
   * in N minutes."). A rejected `onSubmit` shows its message there too.
   */
  error?: React.ReactNode;
  /**
   * Errors of the fields from the server's answer, for example under Email
   * address: "This email address already has an account. <a>Sign in</a> or
   * use another address." `true` marks a field without a sentence. Each goes
   * away once its field is edited; give a new object to show them again.
   */
  fieldErrors?: CallerFieldErrors<SignUpField>;
  /** The line under the title (default "Join us today and get started with your account"). */
  description?: React.ReactNode;
  /** The footer line: "Already have an account? <a>Sign in here</a>". */
  footer?: React.ReactNode;
  /** The tip box (default SIGN_UP_TIPS); `null` for none. */
  tips?: AuthTips | null;
  className?: string;
}

/** The sign-up card (AuthForm): username, email address, password and its confirmation. */
const SignUpForm: React.FC<ISignUpForm> = ({
  onSubmit,
  loading,
  children,
  error,
  fieldErrors,
  description = "Join us today and get started with your account",
  footer,
  tips = SIGN_UP_TIPS,
  className,
}) => {
  const { formMethods, handleSubmit } = useSignUpForm({ onSubmit });
  const submitError = formMethods.formState.errors.root?.submit?.message;
  const busy = Boolean(loading) || formMethods.formState.isSubmitting;
  const caller = useCallerFieldErrors(fieldErrors, (name) => formMethods.setFocus(name));
  const fieldError = (name: SignUpField) => ({
    error: caller.errorOf(name),
    invalid: caller.invalidOf(name),
  });

  return (
    <FormProvider {...formMethods}>
      <AuthForm
        onSubmit={handleSubmit}
        icon="users"
        title="Create account"
        description={description}
        error={error ?? submitError}
        className={className}
        submit={
          // While working it is a plain button: Enter does not send the form twice.
          <Button type={busy ? "button" : "submit"} size="lg" full loading={busy} loadingLabel="Creating account...">
            Create account
          </Button>
        }
        tips={tips ?? undefined}
        footer={footer}
      >
        <Input
          control={formMethods.control}
          name="username"
          label="Username"
          icon="user"
          defaultValue=""
          placeholder="Choose a unique username"
          autoComplete="username"
          {...fieldError("username")}
          onChange={() => caller.edit("username")}
          rules={{
            required: "Username is required",
            minLength: {
              value: 3,
              message: "Username must be at least 3 characters",
            },
            maxLength: {
              value: 30,
              message: "Username must not exceed 30 characters",
            },
            pattern: {
              value: /^[a-zA-Z0-9_-]+$/,
              message: "Username can only contain letters, numbers, underscores, and hyphens",
            },
          }}
        />

        <Input
          control={formMethods.control}
          name="email"
          label="Email address"
          icon="mail"
          type="email"
          defaultValue=""
          placeholder="Enter your email address"
          autoComplete="email"
          // Account emails are case-insensitive; phones must not capitalise
          // or "correct" them.
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          {...fieldError("email")}
          onChange={() => caller.edit("email")}
          rules={{
            required: "Email address is required",
            pattern: {
              value: EMAIL_PATTERN,
              message: "Please enter a valid email address",
            },
            maxLength: {
              value: 320,
              message: "Email address is too long",
            },
          }}
          help="We'll use this email to send important account updates"
        />

        <Input
          control={formMethods.control}
          name="password"
          label="Password"
          icon="lock"
          {...fieldError("password")}
          onChange={() => {
            caller.edit("password");
            // Re-check the confirmation against the new password, once the
            // user has started typing it.
            if (formMethods.getValues("verifyPassword")) formMethods.trigger("verifyPassword");
          }}
          defaultValue=""
          placeholder="Create a strong password"
          autoComplete="new-password"
          type="password"
          rules={NEW_PASSWORD_RULES}
          help={NEW_PASSWORD_HELP_TEXT}
        />

        <Input
          control={formMethods.control}
          name="verifyPassword"
          label="Confirm password"
          icon="lock"
          {...fieldError("verifyPassword")}
          onChange={() => caller.edit("verifyPassword")}
          defaultValue=""
          autoComplete="new-password"
          type="password"
          rules={repeatPasswordRules(() => formMethods.getValues("password"))}
          help="Must match the password entered above"
        />

        {children}
      </AuthForm>
    </FormProvider>
  );
};

export default SignUpForm;
