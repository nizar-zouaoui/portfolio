import type { ReactNode } from "react";

import type { CallerFieldErrors } from "@nizar-repo/authenticator";

import Link from "next/link";

import { loginHref } from "helpers/returnPath";

/**
 * What the sign-in and sign-up forms show for a refused call: the form's
 * message line and the fields to mark, in plain words instead of the
 * server's own text (flows f01-02a, f01-02b, f02-01b).
 */
export type FormErrorView<Field extends string> = {
  error?: ReactNode;
  fieldErrors?: CallerFieldErrors<Field>;
};

type Answer = { status: number; message: string; fields: { path: string; msg: string }[] };

/** The status and body of a refusal of the session routes (SignInError), or null for anything else. */
const answerOf = (error: unknown): Answer | null => {
  if (!(error instanceof Error)) return null;
  const response = (error as { response?: { status?: unknown; data?: unknown } }).response;
  if (!response || typeof response.status !== "number") return null;
  const data = (response.data && typeof response.data === "object" ? response.data : {}) as {
    message?: unknown;
    fields?: unknown;
  };
  const fields = Array.isArray(data.fields)
    ? data.fields.flatMap((field: unknown) => {
        const { path, msg } = (field && typeof field === "object" ? field : {}) as { path?: unknown; msg?: unknown };
        return typeof path === "string" ? [{ path, msg: typeof msg === "string" ? msg : "" }] : [];
      })
    : [];
  return {
    status: response.status,
    message: typeof data.message === "string" ? data.message : "",
    fields,
  };
};

/** The session routes' own answer when the auth API cannot be reached (kept: already plain). */
export const AUTH_UNAVAILABLE_MESSAGE = "Signing in is not possible right now. Please try again in a moment.";

const unavailable = (answer: Answer) => answer.status >= 500 || answer.message === AUTH_UNAVAILABLE_MESSAGE;

export const WRONG_DETAILS = "The email address or password is not correct.";
export const SIGN_IN_FAILED = "Signing in did not work. Please try again.";
export const SIGN_IN_CHECK = "Check the email address and the password, then try again.";
export const SOMETHING_WENT_WRONG = "Something went wrong. Please try again.";

/** "Too many attempts. Try again in N minutes." as the sign-in page says it. */
const signInLimit = (message: string) => {
  const wait = /Try again in \d+ minutes?\./.exec(message)?.[0];
  return `Too many sign-in attempts. ${wait ?? "Try again later."}`;
};

/** A refused sign-in: one line above the fields; the fields are marked for wrong details only. */
export const signInErrorView = (error: unknown): FormErrorView<"email" | "password"> => {
  if (!error) return {};
  const answer = answerOf(error);
  if (!answer) return { error: SIGN_IN_FAILED };
  if (answer.status === 401) return { error: WRONG_DETAILS, fieldErrors: { email: true, password: true } };
  if (answer.status === 429) return { error: signInLimit(answer.message) };
  if (answer.status === 422) return { error: SIGN_IN_CHECK };
  if (unavailable(answer)) return { error: AUTH_UNAVAILABLE_MESSAGE };
  return { error: SIGN_IN_FAILED };
};

type SignUpField = "username" | "email" | "password" | "verifyPassword";

/** The sign-up form's own sentences for a field the server refused (422). */
const SIGN_UP_FIELD_SENTENCES: Record<string, { field: SignUpField; sentence: string }> = {
  username: { field: "username", sentence: "Username can only contain letters, numbers, underscores, and hyphens" },
  email: { field: "email", sentence: "Please enter a valid email address" },
  password: { field: "password", sentence: "Password must be at least 8 characters long" },
};

export const USERNAME_TAKEN = "This username is taken. Choose another one.";

/** Under Email address: the address has an account, with a way to sign in (the return path kept). */
export const emailInUse = (next: string | null): ReactNode => (
  <>
    This email address already has an account.{" "}
    <Link href={loginHref(next)} className="dn-link">
      Sign in
    </Link>{" "}
    or use another address.
  </>
);

/** A refused sign-up: a taken address or username under its field, anything else on the form's line. */
export const signUpErrorView = (error: unknown, next: string | null = null): FormErrorView<SignUpField> => {
  if (!error) return {};
  const answer = answerOf(error);
  if (!answer) return { error: SOMETHING_WENT_WRONG };
  const paths = answer.fields.map((field) => field.path);
  if (answer.status === 400 && answer.message.startsWith("Duplicate keys")) {
    const fieldErrors: CallerFieldErrors<SignUpField> = {};
    if (paths.includes("email")) fieldErrors.email = emailInUse(next);
    if (paths.includes("username")) fieldErrors.username = USERNAME_TAKEN;
    return Object.keys(fieldErrors).length > 0 ? { fieldErrors } : { error: SOMETHING_WENT_WRONG };
  }
  if (answer.status === 422) {
    const fieldErrors: CallerFieldErrors<SignUpField> = {};
    for (const path of paths) {
      const known = SIGN_UP_FIELD_SENTENCES[path];
      if (known) fieldErrors[known.field] = known.sentence;
    }
    return Object.keys(fieldErrors).length > 0 ? { fieldErrors } : { error: SOMETHING_WENT_WRONG };
  }
  if (answer.status === 429) return { error: answer.message || "Too many attempts. Try again later." };
  if (unavailable(answer)) return { error: AUTH_UNAVAILABLE_MESSAGE };
  return { error: SOMETHING_WENT_WRONG };
};
