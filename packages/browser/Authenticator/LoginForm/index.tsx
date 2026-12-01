import React from "react";
import { FormProvider } from "react-hook-form";

import { Button, IBasicForm, Input } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";

import useLoginForm from "./useLoginForm";
import { FORGOT_PASSWORD_HREF } from "../passwordRules";
import { ClassicLoginBodyType } from "../types";
import { EMAIL_PATTERN } from "../validation";

interface ILoginForm extends IBasicForm<ClassicLoginBodyType> {
  /**
   * Where "Forgot your password?" leads: the Next client's page by default,
   * a plain link so it works from the dashboard too (same site, another app).
   */
  forgotPasswordHref?: string;
}

const LoginForm: React.FC<ILoginForm> = ({
  onSubmit,
  loading,
  forgotPasswordHref = FORGOT_PASSWORD_HREF,
}) => {
  const { formMethods, handleSubmit } = useLoginForm({ onSubmit });
  const submitError = formMethods.formState.errors.root?.submit?.message;
  const busy = loading || formMethods.formState.isSubmitting;

  return (
    <FormProvider {...formMethods}>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="unified-form-container w-full"
      >
        {/* Form Header */}
        <div className="text-center pb-6 border-b border-neutral-200 dark:border-neutral-700 mb-6">
          {/* Renders at the default icon size (w-5 h-5): under Tailwind 3 the
              default size classes won over the w-12 h-12 passed here. */}
          <Icons.User className="text-primary-600 mx-auto mb-4" />
          <div>
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white">
              Welcome Back
            </h2>
            <p className="text-gray-600 dark:text-gray-400">
              Sign in to your account to continue
            </p>
          </div>
        </div>

        {/* Form Fields */}
        <div className="space-y-6">
          <Input
            control={formMethods.control}
            name="email"
            label="Email Address"
            defaultValue=""
            displayName="Email"
            placeholder="Enter your email address"
            autoComplete="email"
            // Account emails are case-insensitive; phones must not capitalise
            // or "correct" them.
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            leftIcon={<Icons.Mail className="w-4 h-4" />}
            size="lg"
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
            displayName="Password"
            placeholder="Enter your password"
            autoComplete="current-password"
            type="password"
            size="lg"
            rules={{ required: "Password is required" }}
          />
        </div>

        {/* Form Actions */}
        <div className="space-y-4 mt-6">
          {submitError && (
            <p
              role="alert"
              className="text-sm text-error-600 dark:text-error-400"
            >
              {submitError}
            </p>
          )}
          <Button
            type="submit"
            variant={busy ? "outline" : "primary"}
            size="lg"
            disabled={busy}
            className="w-full"
          >
            {busy ? (
              <>
                <Icons.LoadingSpinner className="w-4 h-4" />
                Signing In...
              </>
            ) : (
              <>
                <Icons.CheckCircle className="w-4 h-4" />
                Sign In
              </>
            )}
          </Button>
          {/* After the button, so the keyboard order stays email, password,
              show password, Sign In. */}
          <p className="text-center text-sm">
            <a
              href={forgotPasswordHref}
              className="text-primary-600 hover:text-primary-500 dark:text-primary-400 dark:hover:text-primary-300 font-medium transition-colors"
            >
              Forgot your password?
            </a>
          </p>
        </div>

        {/* Form Help */}
        <div className="unified-form-help">
          <Icons.InformationCircle className="w-5 h-5 text-info-500 shrink-0" />
          <div className="text-sm text-gray-600 dark:text-gray-400">
            <p className="font-medium mb-1">Sign In Tips:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Use the email address associated with your account</li>
              <li>Password is case-sensitive</li>
              <li>
                Contact support if you&apos;re having trouble accessing your
                account
              </li>
            </ul>
          </div>
        </div>
      </form>
    </FormProvider>
  );
};

export default LoginForm;
