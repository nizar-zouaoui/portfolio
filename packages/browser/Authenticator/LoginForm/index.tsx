"use client";

import React from "react";
import { FormProvider } from "react-hook-form";

import { Button, IBasicForm, Input } from "@nizar-repo/ui";

import useLoginForm from "./useLoginForm";
import AuthForm, { type AuthTips } from "../AuthForm";
import useCallerFieldErrors, { type CallerFieldErrors } from "../AuthForm/useCallerFieldErrors";
import { FORGOT_PASSWORD_HREF } from "../passwordRules";
import { ClassicLoginBodyType } from "../types";
import { EMAIL_PATTERN } from "../validation";

/** The sign-in card's tips: the third points to the Forgot link (the app has no support address). */
export const SIGN_IN_TIPS: AuthTips = {
  title: "Sign-in tips:",
  items: [
    "Use the email address associated with your account",
    "Password is case-sensitive",
    "Forgot your password? Use the link above to choose a new one",
  ],
};

type LoginField = "email" | "password";

interface ILoginForm extends IBasicForm<ClassicLoginBodyType> {
  /**
   * Where "Forgot your password?" leads: the Next client's page by default,
   * a plain link so it works from the dashboard too (same site, another app).
   */
  forgotPasswordHref?: string;
  /**
   * The form's message line above the fields: why signing in did not work
   * ("The email address or password is not correct."). A rejected `onSubmit`
   * shows its message there too.
   */
  error?: React.ReactNode;
  /** Errors of the fields from the server's answer; `true` marks a field without a sentence. */
  fieldErrors?: CallerFieldErrors<LoginField>;
  /** The line under the title (default "Sign in to your account to continue"). */
  description?: React.ReactNode;
  /** The footer line: "Don't have an account? <a>Sign up here</a>". */
  footer?: React.ReactNode;
  /** The tip box (default SIGN_IN_TIPS); `null` for none. */
  tips?: AuthTips | null;
  className?: string;
}

/** The sign-in card (AuthForm): email address, password, the forgot link, Sign in. */
const LoginForm: React.FC<ILoginForm> = ({
  onSubmit,
  loading,
  forgotPasswordHref = FORGOT_PASSWORD_HREF,
  error,
  fieldErrors,
  description = "Sign in to your account to continue",
  footer,
  tips = SIGN_IN_TIPS,
  className,
}) => {
  const { formMethods, handleSubmit } = useLoginForm({ onSubmit });
  const submitError = formMethods.formState.errors.root?.submit?.message;
  const busy = Boolean(loading) || formMethods.formState.isSubmitting;
  const caller = useCallerFieldErrors(fieldErrors, (name) => formMethods.setFocus(name));

  return (
    <FormProvider {...formMethods}>
      <AuthForm
        onSubmit={handleSubmit}
        icon="user"
        title="Welcome back"
        description={description}
        error={error ?? submitError}
        className={className}
        forgot={<a href={forgotPasswordHref}>Forgot your password?</a>}
        submit={
          // While working it is a plain button: Enter does not send the form twice.
          <Button type={busy ? "button" : "submit"} size="lg" full loading={busy} loadingLabel="Signing in...">
            Sign in
          </Button>
        }
        tips={tips ?? undefined}
        footer={footer}
      >
        <Input
          control={formMethods.control}
          name="email"
          label="Email address"
          defaultValue=""
          placeholder="Enter your email address"
          autoComplete="email"
          // Account emails are case-insensitive; phones must not capitalise
          // or "correct" them.
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          icon="mail"
          type="email"
          error={caller.errorOf("email")}
          invalid={caller.invalidOf("email")}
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
        />

        {/* Only "required" applies at login: an existing account may have a
            password that is shorter than what sign-up now asks for. */}
        <Input
          control={formMethods.control}
          name="password"
          label="Password"
          defaultValue=""
          placeholder="Enter your password"
          autoComplete="current-password"
          type="password"
          icon="lock"
          error={caller.errorOf("password")}
          invalid={caller.invalidOf("password")}
          onChange={() => caller.edit("password")}
          rules={{ required: "Password is required" }}
        />
      </AuthForm>
    </FormProvider>
  );
};

export default LoginForm;
