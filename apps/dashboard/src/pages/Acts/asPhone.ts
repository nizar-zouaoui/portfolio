import { onTestFinished, vi } from "vitest";

/**
 * Test helper of the Acts, Online bookings, Calendar and Home tests: makes
 * `matchMedia` answer the phone query (under 600px), so `useIsPhone()` is
 * true until the test ends.
 */
export const asPhone = () => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: query.includes("max-width"),
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) satisfies MediaQueryList,
  );
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
};
