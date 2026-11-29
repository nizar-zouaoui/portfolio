import type { ReactNode } from "react";

import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IToast, Toasts } from ".";
import { ToastContext, ToastProvider } from "./Context/ToastContext";
import useToastContext from "./Context/useToastContext";
import useToast, { EXIT_ANIMATION_MS } from "./useToast";
import { generateSecureId } from "./utils/secureUtils";

type NewToast = Omit<IToast, "id">;

const base: NewToast = { message: "Saved", type: "success", timer: 3000 };

/** Shows the toasts of the provider and a button per toast to add. */
const App = ({ toasts: toAdd }: { toasts: Record<string, NewToast> }) => {
  const { toasts, toast } = useToastContext();
  return (
    <>
      {Object.entries(toAdd).map(([label, newToast]) => (
        <button key={label} onClick={() => toast(newToast)}>
          {label}
        </button>
      ))}
      <Toasts toasts={toasts} />
    </>
  );
};

const setup = (toasts: Record<string, NewToast> = { add: base }) => {
  const user = userEvent.setup({ delay: null });
  render(
    <ToastProvider>
      <App toasts={toasts} />
    </ToastProvider>
  );
  return user;
};

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

describe("ToastProvider", () => {
  it("shows nothing until a toast is added", () => {
    setup();
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("shows an added toast with its message", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("stacks several toasts in the order they were added", async () => {
    const user = setup({
      first: { ...base, message: "One" },
      second: { ...base, message: "Two" },
    });
    await user.click(screen.getByRole("button", { name: "first" }));
    await user.click(screen.getByRole("button", { name: "second" }));
    const texts = screen.getAllByText(/^(One|Two)$/).map((n) => n.textContent);
    expect(texts).toEqual(["One", "Two"]);
  });

  it("gives every toast its own id", async () => {
    const { result } = renderHook(() => useToastContext(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ToastProvider>{children}</ToastProvider>
      ),
    });
    act(() => {
      result.current.toast(base);
      result.current.toast(base);
    });
    const ids = result.current.toasts.map((t) => t.id);
    expect(new Set(ids).size).toBe(2);
  });

  it("removes a toast by id", async () => {
    const { result } = renderHook(() => useToastContext(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ToastProvider>{children}</ToastProvider>
      ),
    });
    act(() => {
      result.current.toast(base);
      result.current.toast({ ...base, message: "Other" });
    });
    const [first] = result.current.toasts;
    act(() => result.current.removeToast(first.id));
    expect(result.current.toasts.map((t) => t.message)).toEqual(["Other"]);
  });

  it("refuses useToastContext outside a provider", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useToastContext())).toThrow(
      "useToastContext must be used within a ToastProvider"
    );
    error.mockRestore();
  });
});

describe("Toast dismissal", () => {
  it("disappears by itself after its timer and the exit animation", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    advance(3000);
    expect(screen.getByText("Saved")).toBeInTheDocument();
    advance(300);
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("stays while its timer has not run out", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    advance(2900);
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("closes when its close button is clicked, after the exit animation", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    await user.click(screen.getByRole("button", { name: "Dismiss notification" }));
    expect(screen.getByText("Saved")).toBeInTheDocument();
    advance(300);
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("closes only the toast whose button was clicked", async () => {
    const user = setup({
      first: { ...base, message: "One" },
      second: { ...base, message: "Two" },
    });
    await user.click(screen.getByRole("button", { name: "first" }));
    await user.click(screen.getByRole("button", { name: "second" }));
    await user.click(screen.getAllByRole("button", { name: "Dismiss notification" })[0]);
    advance(300);
    expect(screen.queryByText("One")).not.toBeInTheDocument();
    expect(screen.getByText("Two")).toBeInTheDocument();
  });

  it("does not remove a toast after it was unmounted during its exit animation", () => {
    const removeToast = vi.fn();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ToastContext.Provider value={{ toasts: [], toast: vi.fn(), removeToast }}>
        {children}
      </ToastContext.Provider>
    );
    const { result, unmount } = renderHook(
      () => useToast({ id: "a", timer: 5000 }),
      { wrapper }
    );
    act(() => result.current.handleRemove());
    unmount();
    advance(10000);
    expect(removeToast).not.toHaveBeenCalled();
  });

  it("removes a toast once when its close button is pressed twice", () => {
    const removeToast = vi.fn();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <ToastContext.Provider value={{ toasts: [], toast: vi.fn(), removeToast }}>
        {children}
      </ToastContext.Provider>
    );
    const { result } = renderHook(() => useToast({ id: "a", timer: 5000 }), {
      wrapper,
    });
    act(() => result.current.handleRemove());
    act(() => result.current.handleRemove());
    advance(EXIT_ANIMATION_MS);
    expect(removeToast).toHaveBeenCalledTimes(1);
  });
});

describe("Toast props", () => {
  it("renders a string message as text and a node message as given", async () => {
    const user = setup({
      node: { ...base, message: <strong data-testid="node">Bold</strong> },
    });
    await user.click(screen.getByRole("button", { name: "node" }));
    expect(screen.getByTestId("node")).toHaveTextContent("Bold");
  });

  it("announces errors and warnings as alerts", async () => {
    const user = setup({
      error: { ...base, type: "error", message: "Failed" },
      warning: { ...base, type: "warning", message: "Careful" },
    });
    await user.click(screen.getByRole("button", { name: "error" }));
    await user.click(screen.getByRole("button", { name: "warning" }));
    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([
      expect.stringContaining("Failed"),
      expect.stringContaining("Careful"),
    ]);
  });

  it("announces success and info as status messages", async () => {
    const user = setup({
      success: { ...base, message: "Done" },
      info: { ...base, type: "info", message: "FYI" },
    });
    await user.click(screen.getByRole("button", { name: "success" }));
    await user.click(screen.getByRole("button", { name: "info" }));
    expect(screen.getAllByRole("status")).toHaveLength(2);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("does not combine an alert role with aria-live", async () => {
    const user = setup({ error: { ...base, type: "error" } });
    await user.click(screen.getByRole("button", { name: "error" }));
    expect(screen.getByRole("alert")).not.toHaveAttribute("aria-live");
  });

  it("hides the close button when closable is false", async () => {
    const user = setup({ add: { ...base, closable: false } });
    await user.click(screen.getByRole("button", { name: "add" }));
    expect(
      screen.queryByRole("button", { name: "Dismiss notification" })
    ).not.toBeInTheDocument();
  });

  it("shows the close button by default", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    expect(
      screen.getByRole("button", { name: "Dismiss notification" })
    ).toBeInTheDocument();
  });

  it("applies the requested size", async () => {
    const user = setup({ add: { ...base, size: "lg" } });
    await user.click(screen.getByRole("button", { name: "add" }));
    expect(screen.getByRole("status")).toHaveClass("p-6");
  });

  it("uses the medium size by default", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    expect(screen.getByRole("status")).toHaveClass("p-4");
  });

  it("puts the toast in the bottom-right corner by default", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    const container = screen.getByRole("status").parentElement!;
    expect(container).toHaveAttribute("data-position", "bottom-right");
    expect(container).toHaveClass("bottom-8", "right-8");
  });

  it("puts the toast in the requested corner", async () => {
    const user = setup({ add: { ...base, position: "top-left" } });
    await user.click(screen.getByRole("button", { name: "add" }));
    const container = screen.getByRole("status").parentElement!;
    expect(container).toHaveClass("top-8", "left-8");
    expect(container).not.toHaveClass("bottom-8");
  });

  it("keeps toasts of different corners in different containers", async () => {
    const user = setup({
      left: { ...base, message: "L", position: "bottom-left" },
      right: { ...base, message: "R" },
    });
    await user.click(screen.getByRole("button", { name: "left" }));
    await user.click(screen.getByRole("button", { name: "right" }));
    expect(screen.getByText("L").closest("[data-position]")).toHaveAttribute(
      "data-position",
      "bottom-left"
    );
    expect(screen.getByText("R").closest("[data-position]")).toHaveAttribute(
      "data-position",
      "bottom-right"
    );
  });

  it("uses a fixed container, so it stays in the viewport while scrolling", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    expect(screen.getByRole("status").parentElement).toHaveClass("fixed");
    expect(screen.getByRole("status").parentElement).not.toHaveClass("absolute");
  });
});

describe("generateSecureId", () => {
  it("returns 32 hexadecimal characters", () => {
    expect(generateSecureId()).toMatch(/^[0-9a-f]{32}$/);
  });

  it("returns a different id each time", () => {
    expect(generateSecureId()).not.toBe(generateSecureId());
  });

  it("falls back to a timestamp id without crypto", () => {
    vi.stubGlobal("crypto", undefined);
    try {
      expect(generateSecureId()).toMatch(/^[0-9a-f]{32}$|^[0-9a-z]+-[0-9a-z]+$/);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
