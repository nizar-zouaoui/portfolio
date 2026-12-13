"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import useToastContext from "./Context/useToastContext";

/** Time the exit animation takes, before the toast is removed. */
export const EXIT_ANIMATION_MS = 300;

/**
 * The life of one toast: after `timer` ms it starts to leave and is removed
 * once the exit time is over. Without a timer (a persistent toast) it stays
 * until `handleRemove` (its Close button).
 */
const useToast = ({ id, timer }: { id: string; timer?: number }) => {
  const { removeToast } = useToastContext();
  const [isExiting, setIsExiting] = useState(false);
  const manualRemoveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer === undefined) return;
    const displayTimer = setTimeout(() => {
      setIsExiting(true);
    }, timer);

    const removeTimer = setTimeout(() => {
      removeToast(id);
    }, timer + EXIT_ANIMATION_MS);

    return () => {
      clearTimeout(displayTimer);
      clearTimeout(removeTimer);
    };
  }, [id, timer, removeToast]);

  // Clear a pending manual removal when the toast goes away first.
  useEffect(
    () => () => {
      if (manualRemoveTimer.current) clearTimeout(manualRemoveTimer.current);
    },
    []
  );

  const handleRemove = useCallback(() => {
    setIsExiting(true);
    if (manualRemoveTimer.current) return;
    manualRemoveTimer.current = setTimeout(() => {
      removeToast(id);
    }, EXIT_ANIMATION_MS);
  }, [id, removeToast]);

  return {
    isExiting,
    handleRemove,
  };
};

export default useToast;
