"use client";
import { useState } from "react";

import { SignUpForm } from "@nizar-repo/authenticator";
import { Button } from "@nizar-repo/ui";
import PracticeFields from "Components/Application/PracticeFields";

import useClassicSignUp, { AccountKind } from "./useClassicSignUp";

const CHOICES: { kind: AccountKind; label: string; text: string }[] = [
  {
    kind: "patient",
    label: "I am a patient",
    text: "Create your account.",
  },
  {
    kind: "dentist",
    label: "I am a dentist",
    text: "Create your account and apply for your practice; an administrator approves it.",
  },
];

/**
 * Sign-up starts with a choice. Both paths create the same account with the
 * same call (the server is never told which one was chosen); a dentist also
 * sends an application with the practice details.
 */
const SignUp = () => {
  const [kind, setKind] = useState<AccountKind | null>(null);
  const { onSubmit, loading } = useClassicSignUp(kind ?? "patient");

  if (!kind)
    return (
      <div className="w-full max-w-md mx-auto unified-form-container space-y-4">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white text-center">
          Who are you?
        </h2>
        {CHOICES.map((choice) => (
          <div key={choice.kind} className="space-y-1">
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => setKind(choice.kind)}
            >
              {choice.label}
            </Button>
            <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
              {choice.text}
            </p>
          </div>
        ))}
      </div>
    );

  return (
    <div className="w-full max-w-md mx-auto space-y-4">
      <p className="text-sm text-gray-600 dark:text-gray-400 text-center">
        {kind === "dentist" ? "Signing up as a dentist." : "Signing up as a patient."}{" "}
        <button
          type="button"
          className="text-primary-600 hover:text-primary-500 dark:text-primary-400 font-medium"
          onClick={() => setKind(null)}
        >
          Change
        </button>
      </p>
      <SignUpForm key={kind} loading={loading} onSubmit={onSubmit}>
        {kind === "dentist" && <PracticeFields />}
      </SignUpForm>
    </div>
  );
};

export default SignUp;
