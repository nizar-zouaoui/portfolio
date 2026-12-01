import { useEffect } from "react";
import { SubmitHandler, useForm } from "react-hook-form";

import { ACT_DURATION_LIMITS } from "@nizar-repo/medical-histories-types";

import { omitUnchangedFormFields } from "helpers/omitUnchangedFormFields";

import { AddActType, EditActType } from ".";
import { actFieldErrors, toActBody } from "./actFields";

type FormProps = {
  defaultValues?: EditActType;
  onSubmit: SubmitHandler<AddActType>;
  error?: unknown;
};

const useActForm = ({ defaultValues, onSubmit, error }: FormProps) => {
  const formMethods = useForm<AddActType>({
    // An act stored before durations existed is edited as 30 minutes.
    defaultValues: defaultValues && {
      ...defaultValues,
      durationMinutes:
        defaultValues.durationMinutes ?? ACT_DURATION_LIMITS.DEFAULT,
    },
  });
  const { setError } = formMethods;
  // The API's validation errors go on their fields (the toast says it too).
  useEffect(() => {
    for (const { name, message } of actFieldErrors(error))
      setError(name, { type: "server", message });
  }, [error, setError]);
  return {
    formMethods,
    handleSubmit: formMethods.handleSubmit(
      omitUnchangedFormFields(formMethods.formState.dirtyFields, (values) =>
        onSubmit(toActBody(values)),
      ),
    ),
  };
};

export default useActForm;
