import { onTestFinished, vi } from "vitest";

/**
 * Makes the test's window a phone (under 600px wide) for `useIsPhone`, until
 * the test ends: `matchMedia` answers true for the phone query.
 */
export const asPhone = () => {
  vi.stubGlobal(
    "matchMedia",
    (query: string): MediaQueryList => {
      const list = new EventTarget();
      return Object.assign(list, {
        matches: query.includes("max-width: 599px"),
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
      });
    },
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
};
