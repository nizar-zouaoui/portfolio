"use client";

import React, { useEffect, useRef, useState } from "react";

/**
 * Errors a page gives a form's fields from the server's answer: a sentence
 * (it may hold a link: "This email address already has an account. Sign in
 * or use another address."), or `true` to mark the field without a sentence
 * (the form's message line explains it). Keyed by the field's name.
 */
export type CallerFieldErrors<Name extends string> = Partial<Record<Name, React.ReactNode>>;

/**
 * The caller's field errors, each hidden once its field is edited, and all
 * shown again when the caller gives new ones. Focus goes to the first field
 * with an error.
 */
const useCallerFieldErrors = <Name extends string>(
  fieldErrors: CallerFieldErrors<Name> | undefined,
  focus: (name: Name) => void,
) => {
  const [edited, setEdited] = useState<ReadonlySet<Name>>(new Set());
  const [given, setGiven] = useState(fieldErrors);

  // New errors from the caller: show them all again (state adjusted while rendering).
  if (given !== fieldErrors) {
    setGiven(fieldErrors);
    setEdited(new Set());
  }

  // The latest focus function; the effect runs only when the caller gives new errors.
  const focusRef = useRef(focus);
  useEffect(() => {
    focusRef.current = focus;
  });
  useEffect(() => {
    const first = fieldErrors && (Object.keys(fieldErrors) as Name[]).find((name) => fieldErrors[name]);
    if (first) focusRef.current(first);
  }, [fieldErrors]);

  const value = (name: Name) => (edited.has(name) ? undefined : fieldErrors?.[name]);

  return {
    /** The field's sentence (a node), if any. */
    errorOf: (name: Name): React.ReactNode => {
      const error = value(name);
      return error === true ? undefined : error;
    },
    /** Whether the field is marked invalid by the caller. */
    invalidOf: (name: Name) => Boolean(value(name)),
    /** Call when the field changes: its caller error goes away. */
    edit: (name: Name) => {
      if (fieldErrors?.[name] && !edited.has(name)) setEdited(new Set(edited).add(name));
    },
  };
};

export default useCallerFieldErrors;
