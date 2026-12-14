import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import useOwnSearchParams from "helpers/useOwnSearchParams";

// The router's two hooks, steered by the test: what the list's render sees.
const router = vi.hoisted(() => ({
  pathname: "/patients",
  setSearchParams: vi.fn(),
}));
vi.mock("react-router", () => ({
  createSearchParams: (init: Record<string, string>) => new URLSearchParams(init),
  useLocation: () => ({ pathname: router.pathname }),
  useSearchParams: () => [new URLSearchParams("page=3"), router.setSearchParams],
}));

const addressAtStart = window.location.pathname + window.location.search;

beforeEach(() => {
  router.pathname = "/patients";
  router.setSearchParams.mockClear();
});
afterEach(() => window.history.replaceState(null, "", addressAtStart));

const QUERY = { page: "1", "sort-field": "startsAt" };

describe("useOwnSearchParams", () => {
  it("reads and writes the address like useSearchParams while the list's page is shown", () => {
    const { result } = renderHook(() => useOwnSearchParams());
    const [searchParams, setSearchParams] = result.current;

    expect(searchParams.get("page")).toBe("3");
    setSearchParams(QUERY, { replace: true });
    expect(router.setSearchParams).toHaveBeenCalledExactlyOnceWith(QUERY, { replace: true });
  });

  it("drops a write that leaves the query as it is, so a list's effect does not navigate again and again", () => {
    const { result } = renderHook(() => useOwnSearchParams());
    result.current[1]({ page: "3" }, { replace: true });
    expect(router.setSearchParams).not.toHaveBeenCalled();
  });

  it("drops a write once the list is rendered with another page's location", () => {
    const { result, rerender } = renderHook(() => useOwnSearchParams());

    // Leaving: the list renders once more, now with the next page's location.
    router.pathname = "/patients/64a/medical-histories";
    rerender();
    result.current[1](QUERY, { replace: true });

    expect(router.setSearchParams).not.toHaveBeenCalled();
  });

  it("drops a late write when the browser's address has already moved on", () => {
    const { result } = renderHook(() => useOwnSearchParams());
    const lateWrite = result.current[1];

    // Back was pressed: the address changed before the router rendered the next page.
    window.history.replaceState(null, "", "/somewhere-else");
    lateWrite(QUERY, { replace: true });

    expect(router.setSearchParams).not.toHaveBeenCalled();
  });

  it("gives a new setter when the location changes, so a list's effect runs again and is refused", () => {
    const { result, rerender } = renderHook(() => useOwnSearchParams());
    const first = result.current[1];
    rerender();
    expect(result.current[1]).toBe(first);

    router.pathname = "/acts";
    rerender();
    expect(result.current[1]).not.toBe(first);
  });
});
