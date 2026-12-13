"use client";
import { useMemo } from "react";

import { LoginForm } from "@nizar-repo/authenticator";

import Link from "next/link";

import { signUpHref } from "helpers/returnPath";

import useClassicLogin from "./useClassicLogin";
import { signInErrorView } from "../authErrors";

/**
 * The sign-in card: a refusal is shown inside it (the message line, and both
 * fields marked for wrong details), and the footer leads to sign-up with the
 * return path kept.
 */
const Login = ({ next = null }: { next?: string | null }) => {
  const { onSubmit, loading, error } = useClassicLogin();
  // One object per refusal: the form shows the marks again for a new one.
  const view = useMemo(() => signInErrorView(error), [error]);
  return (
    <LoginForm
      loading={loading}
      onSubmit={onSubmit}
      error={view.error}
      fieldErrors={view.fieldErrors}
      footer={
        <>
          Don&apos;t have an account? <Link href={signUpHref(next)}>Sign up here</Link>
        </>
      }
    />
  );
};

export default Login;
