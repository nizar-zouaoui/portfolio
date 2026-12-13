"use client";

import { SubmitHandler, useForm } from "react-hook-form";

import { ClassicLoginBodyType } from "../types";

type LoginForm = {
  onSubmit: SubmitHandler<ClassicLoginBodyType>;
};

const useLoginForm = ({ onSubmit }: LoginForm) => {
  const formMethods = useForm<ClassicLoginBodyType>();
  const submit = formMethods.handleSubmit(
    // Returned, so react-hook-form tracks `isSubmitting` until it settles.
    (data, event) => onSubmit(data, event)
  );

  return {
    formMethods,
    handleSubmit: async (event?: React.BaseSyntheticEvent) => {
      try {
        await submit(event);
      } catch (error) {
        // A rejected onSubmit is shown on the form, not lost.
        formMethods.setError("root.submit", {
          type: "submit",
          message:
            error instanceof Error && error.message
              ? error.message
              : "Something went wrong. Please try again.",
        });
      }
    },
  };
};

export default useLoginForm;
