import { useEffect } from "react";
import { SubmitHandler, useForm } from "react-hook-form";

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
    defaultValues,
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
        onSubmit(toActBody(values))
      )
    ),
  };
};

export default useActForm;
