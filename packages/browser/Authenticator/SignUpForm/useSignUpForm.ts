"use client";

import { SubmitHandler, useForm } from "react-hook-form";

import { ClassicSignUpBodyType } from "../types";

type SignUpForm = {
  onSubmit: SubmitHandler<ClassicSignUpBodyType>;
};

const useSignUpForm = ({ onSubmit }: SignUpForm) => {
  const formMethods = useForm<ClassicSignUpBodyType>();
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

export default useSignUpForm;
