"use client";

import { useCallback, useState } from "react";

/**
 * A value that is either the component's own (from `defaultValue`) or held
 * by the caller (`value` given, `onChange` told of every change). `undefined`
 * means "not held by the caller".
 */
export const useControllable = <T>(
  value: T | undefined,
  defaultValue: T,
  onChange?: (value: T) => void,
) => {
  const [own, setOwn] = useState<T>(defaultValue);
  const controlled = value !== undefined;
  const current = controlled ? value : own;
  const set = useCallback(
    (next: T) => {
      if (!controlled) setOwn(next);
      onChange?.(next);
    },
    [controlled, onChange],
  );
  return [current, set] as const;
};
