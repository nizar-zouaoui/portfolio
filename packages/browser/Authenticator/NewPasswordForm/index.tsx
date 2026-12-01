import React from "react";
import { FormProvider, SubmitHandler, useForm } from "react-hook-form";

import { Button, Input } from "@nizar-repo/ui";
import Icons from "@nizar-repo/ui/src/components/Icons";

import {
  NEW_PASSWORD_HELP_TEXT,
  NEW_PASSWORD_RULES,
  repeatPasswordRules,
} from "../passwordRules";

export type NewPasswordValues = { password: string; verifyPassword: string };

interface INewPasswordForm {
  /** Called with both fields once they follow the rules and match. */
  onSubmit: SubmitHandler<NewPasswordValues>;
  loading?: boolean;
  /** The submit button's text. */
  submitLabel?: string;
}

/**
 * A new password and its repeat, with the same rules and messages as the
 * sign-up form (passwordRules). Nothing is sent until the form is
 * submitted with valid values. Used by the password reset page.
 */
const NewPasswordForm: React.FC<INewPasswordForm> = ({
  onSubmit,
  loading = false,
  submitLabel = "Set new password",
}) => {
  const formMethods = useForm<NewPasswordValues>();
  const busy = loading || formMethods.formState.isSubmitting;
  const submit = formMethods.handleSubmit((values, event) => onSubmit(values, event));

  return (
    <FormProvider {...formMethods}>
      <form onSubmit={submit} noValidate className="space-y-6">
        <Input
          control={formMethods.control}
          name="password"
          label="New Password"
          onChange={() => {
            // Re-check the repeat against the new value once it was typed.
            if (formMethods.getValues("verifyPassword"))
              formMethods.trigger("verifyPassword");
          }}
          defaultValue=""
          displayName="New Password"
          placeholder="Create a strong password"
          autoComplete="new-password"
          type="password"
          size="lg"
          rules={NEW_PASSWORD_RULES}
          helpText={NEW_PASSWORD_HELP_TEXT}
        />
        <Input
          control={formMethods.control}
          name="verifyPassword"
          label="Repeat New Password"
          defaultValue=""
          displayName="Repeat New Password"
          placeholder="Re-enter the new password"
          autoComplete="new-password"
          type="password"
          size="lg"
          rules={repeatPasswordRules(() => formMethods.getValues("password"))}
          helpText="Must match the password entered above"
        />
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
              Saving...
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </form>
    </FormProvider>
  );
};

export default NewPasswordForm;
