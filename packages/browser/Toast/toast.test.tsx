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

const base: NewToast = { message: "Saved", type: "success", timer: 5000 };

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
    advance(5000);
    expect(screen.getByText("Saved")).toBeInTheDocument();
    advance(300);
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("stays while its timer has not run out", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    advance(4900);
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("stays at least its tone's minimum time: 4 s for success, 8 s for an error", async () => {
    const user = setup({
      success: { ...base, message: "Done", timer: 2000 },
      error: { ...base, type: "error", message: "Failed", timer: 2000 },
    });
    await user.click(screen.getByRole("button", { name: "success" }));
    await user.click(screen.getByRole("button", { name: "error" }));
    advance(3900);
    expect(screen.getByText("Done")).toBeInTheDocument();
    advance(400);
    expect(screen.queryByText("Done")).not.toBeInTheDocument();
    advance(3600);
    expect(screen.getByText("Failed")).toBeInTheDocument();
    advance(400);
    expect(screen.queryByText("Failed")).not.toBeInTheDocument();
  });

  it("keeps a persistent toast until it is closed, with a Close button and no timer line", async () => {
    const user = setup({ add: { ...base, persistent: true, closable: false } });
    await user.click(screen.getByRole("button", { name: "add" }));
    advance(60_000);
    const toast = screen.getByRole("status");
    expect(toast.querySelector(".dn-toast__timer")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Close" }));
    advance(300);
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
  });

  it("runs its timer line over its time", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    const toast = screen.getByRole("status");
    expect(toast.style.getPropertyValue("--dn-toast-time")).toBe("5000ms");
    expect(toast.querySelector(".dn-toast__bar")).toHaveClass("dn-toast__bar--run");
  });

  it("closes when its close button is clicked, after the exit animation", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    await user.click(screen.getByRole("button", { name: "Close" }));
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
    await user.click(screen.getAllByRole("button", { name: "Close" })[0]);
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
      screen.queryByRole("button", { name: "Close" })
    ).not.toBeInTheDocument();
  });

  it("shows the close button by default", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "add" }));
    expect(
      screen.getByRole("button", { name: "Close" })
    ).toBeInTheDocument();
  });

  it("shows the title and its line of help", async () => {
    const user = setup({
      add: { ...base, type: "warning", message: "Too many requests.", text: "Wait a moment and try again." },
    });
    await user.click(screen.getByRole("button", { name: "add" }));
    const toast = screen.getByRole("alert");
    expect(toast).toHaveClass("dn-toast", "dn-toast--warning");
    expect(toast.querySelector(".dn-toast__title")).toHaveTextContent("Too many requests.");
    expect(toast.querySelector(".dn-toast__text")).toHaveTextContent("Wait a moment and try again.");
  });

  it("puts every toast in one stack pinned bottom right, the newest last", async () => {
    const user = setup({
      left: { ...base, message: "L", position: "top-left" },
      right: { ...base, message: "R" },
    });
    await user.click(screen.getByRole("button", { name: "left" }));
    await user.click(screen.getByRole("button", { name: "right" }));
    const stack = screen.getByText("L").closest(".dn-toast-stack");
    expect(stack).toHaveClass("dn-toast-stack--fixed");
    expect(stack).toHaveAttribute("data-position", "bottom-right");
    expect(screen.getByText("R").closest(".dn-toast-stack")).toBe(stack);
    expect(Array.from(stack!.children).map((t) => t.textContent)).toEqual(["L", "R"]);
  });

  it("draws no stack while there is no toast", () => {
    setup();
    expect(document.querySelector(".dn-toast-stack")).toBeNull();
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
