import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import SignOutEverywhere from "./SignOutEverywhere";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Sign out everywhere", () => {
  it("ends every session through /api/session/everywhere, then leaves the page", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true })));
    vi.stubGlobal("fetch", fetchMock);
    const onSignedOut = vi.fn();
    render(<SignOutEverywhere onSignedOut={onSignedOut} />);

    await userEvent.click(screen.getByRole("button", { name: "Sign out everywhere" }));

    await waitFor(() => expect(onSignedOut).toHaveBeenCalledOnce());
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/session/everywhere",
      expect.objectContaining({ method: "POST" })
    );
  });

  it("says so and stays when it did not work", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 502 })));
    const onSignedOut = vi.fn();
    render(<SignOutEverywhere onSignedOut={onSignedOut} />);

    await userEvent.click(screen.getByRole("button", { name: "Sign out everywhere" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Signing out everywhere did not work"
    );
    expect(onSignedOut).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Sign out everywhere" })).toBeEnabled();
  });

  it("explains that other devices are signed out within the access-token lifetime", () => {
    render(<SignOutEverywhere onSignedOut={() => {}} />);

    expect(screen.getByRole("heading", { name: "Sessions" })).toBeInTheDocument();
    expect(screen.getByText(/Other devices are signed out within 15 minutes/)).toBeInTheDocument();
  });
});
