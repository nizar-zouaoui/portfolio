import { SubmitHandler, useForm } from "react-hook-form";

import { ClassicSignUpBodyType } from "../types";

type SignUpForm = {
  onSubmit: SubmitHandler<ClassicSignUpBodyType>;
};

const useSignUpForm = ({ onSubmit }: SignUpForm) => {
  const formMethods = useForm<ClassicSignUpBodyType>();
  return {
    formMethods,
    handleSubmit: formMethods.handleSubmit((data) => {
      onSubmit(data);
    }),
  };
};

export default useSignUpForm;
