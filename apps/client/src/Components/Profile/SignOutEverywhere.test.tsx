import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import SignOutEverywhere from "./SignOutEverywhere";

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Answers the question (P15) with its own "Sign out everywhere". */
const confirm = async () => {
  const dialog = await screen.findByRole("alertdialog", { name: "Sign out everywhere?" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Sign out everywhere" }));
};

describe("Sign out everywhere", () => {
  it("asks first, and Cancel keeps every session (P15)", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<SignOutEverywhere onSignedOut={vi.fn()} />);

    await userEvent.click(screen.getByRole("button", { name: "Sign out everywhere" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Sign out everywhere?" });
    expect(dialog).toHaveTextContent(
      "Every device where you are signed in, this one included, is signed out. You sign in again with your email address and password."
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("ends every session through /api/session/everywhere, then leaves the page", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ success: true })));
    vi.stubGlobal("fetch", fetchMock);
    const onSignedOut = vi.fn();
    render(<SignOutEverywhere onSignedOut={onSignedOut} />);

    await userEvent.click(screen.getByRole("button", { name: "Sign out everywhere" }));
    await confirm();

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
    await confirm();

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
