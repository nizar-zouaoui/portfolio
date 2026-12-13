"use client";

import { useCallback, useSyncExternalStore } from "react";

/** The phone width of the guidelines: under 600px. */
export const PHONE_QUERY = "(max-width: 599px)";

const supported = () => typeof window !== "undefined" && typeof window.matchMedia === "function";

/**
 * Whether a media query matches now, kept up to date. False on the server
 * and where `matchMedia` is missing (tests), so the desktop form renders first.
 */
export const useMediaQuery = (query: string) => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (!supported()) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => supported() && window.matchMedia(query).matches,
    () => false,
  );
};

/** True on a phone (under 600px wide). */
export const useIsPhone = () => useMediaQuery(PHONE_QUERY);
