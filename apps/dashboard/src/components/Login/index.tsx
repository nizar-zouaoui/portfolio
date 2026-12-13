import React from "react";

import { LoginForm } from "@nizar-repo/authenticator";
import { AppLink } from "@nizar-repo/ui";

import { DASHBOARD_SIGN_IN_TIPS, patientSignUpHref } from "./signIn";
import useClassicLogin from "./useClassicLogin";

/**
 * The dashboard's sign-in (board f07-02): the shared sign-in card, with the
 * server's answer in its message line (proposal P20) and a footer to the
 * patient site's sign-up (proposal P19).
 */
const Login: React.FC = () => {
  const { onSubmit, loading, error } = useClassicLogin();
  return (
    <LoginForm
      loading={loading}
      onSubmit={onSubmit}
      error={error || undefined}
      tips={DASHBOARD_SIGN_IN_TIPS}
      footer={
        <>
          Don&apos;t have an account? <AppLink href={patientSignUpHref()}>Sign up here</AppLink>
        </>
      }
    />
  );
};

export default Login;
