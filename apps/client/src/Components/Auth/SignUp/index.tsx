"use client";
import { useMemo, useState } from "react";

import { AuthForm, SignUpForm } from "@nizar-repo/authenticator";
import { PickList, PickListButton } from "@nizar-repo/ui";
import PracticeFields from "Components/Application/PracticeFields";

import Link from "next/link";

import { loginHref } from "helpers/returnPath";

import useClassicSignUp, { AccountKind } from "./useClassicSignUp";
import { signUpErrorView } from "../authErrors";

const CHOICES: { kind: AccountKind; icon: "user" | "office-building"; label: string; text: string }[] = [
  {
    kind: "patient",
    icon: "user",
    label: "I am a patient",
    text: "Create your account.",
  },
  {
    kind: "dentist",
    icon: "office-building",
    label: "I am a dentist",
    text: "Create your account and apply for your practice; an administrator approves it.",
  },
];

/**
 * Sign-up starts with a choice (f01-01). Both paths create the same account
 * with the same call (the server is never told which one was chosen); a
 * dentist also sends an application with the practice details (f01-02c). A
 * refusal is shown inside the form: a taken address or username under its
 * field, anything else on the form's message line.
 */
const SignUp = ({ next = null }: { next?: string | null }) => {
  const [kind, setKind] = useState<AccountKind | null>(null);
  const { onSubmit, loading, error } = useClassicSignUp(kind ?? "patient");
  const view = useMemo(() => signUpErrorView(error, next), [error, next]);
  const footer = (
    <>
      Already have an account? <Link href={loginHref(next)}>Sign in here</Link>
    </>
  );

  if (!kind)
    return (
      <AuthForm as="section" icon="users" title="Who are you?" footer={footer}>
        <PickList roomy label="Who are you?">
          {CHOICES.map((choice) => (
            <PickListButton
              key={choice.kind}
              icon={choice.icon}
              name={choice.label}
              meta={choice.text}
              onClick={() => setKind(choice.kind)}
            />
          ))}
        </PickList>
      </AuthForm>
    );

  return (
    <>
      <p className="m-0 text-center text-small text-text-muted">
        {kind === "dentist" ? "Signing up as a dentist." : "Signing up as a patient."}{" "}
        <button
          type="button"
          className="dn-link cursor-pointer border-0 bg-transparent p-0 text-small font-semibold underline"
          onClick={() => setKind(null)}
        >
          Change
        </button>
      </p>
      <SignUpForm
        key={kind}
        loading={loading}
        onSubmit={onSubmit}
        error={view.error}
        fieldErrors={view.fieldErrors}
        footer={footer}
      >
        {kind === "dentist" && <PracticeFields section />}
      </SignUpForm>
    </>
  );
};

export default SignUp;
