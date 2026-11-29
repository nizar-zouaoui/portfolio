import { SubmitHandler, useForm } from "react-hook-form";

import { ClassicLoginBodyType } from "../types";

type LoginForm = {
  onSubmit: SubmitHandler<ClassicLoginBodyType>;
};

const useLoginForm = ({ onSubmit }: LoginForm) => {
  const formMethods = useForm<ClassicLoginBodyType>();
  return {
    formMethods,
    handleSubmit: formMethods.handleSubmit((data) => {
      onSubmit(data);
    }),
  };
};

export default useLoginForm;
