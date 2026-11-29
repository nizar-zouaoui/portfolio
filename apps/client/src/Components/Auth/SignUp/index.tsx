"use client";
import { SignUpForm } from "@nizar-repo/authenticator";

import useClassicSignUp from "./useClassicSignUp";

const SignUp = () => {
  const { onSubmit, loading } = useClassicSignUp();
  return (
    <div className="w-full max-w-md mx-auto">
      <SignUpForm loading={loading} onSubmit={onSubmit} />
    </div>
  );
};

export default SignUp;
