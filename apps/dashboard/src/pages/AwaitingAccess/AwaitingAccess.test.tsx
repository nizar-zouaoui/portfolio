import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "testing/render";
import { describe, expect, it, vi } from "vitest";

import AwaitingAccess, { STILL_WAITING_MESSAGE } from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

describe("AwaitingAccess", () => {
  it("says the account is waiting for an administrator", () => {
    renderWithProviders(<AwaitingAccess />, {
      auth: { hasClinicAccess: false },
    });
    expect(
      screen.getByRole("heading", { name: "Waiting for access" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/administrator/)).toBeInTheDocument();
  });

  it("shows the email of the account", () => {
    renderWithProviders(<AwaitingAccess />, {
      auth: { userData: { email: "new@example.com", username: "new" } },
    });
    expect(screen.getByTestId("awaiting-access-email")).toHaveTextContent(
      "new@example.com",
    );
  });

  it("still renders when the user data is not known", () => {
    renderWithProviders(<AwaitingAccess />, { auth: { userData: null } });
    expect(
      screen.getByRole("heading", { name: "Waiting for access" }),
    ).toBeInTheDocument();
  });

  it("logs out when Sign out is pressed", async () => {
    const logout = vi.fn();
    renderWithProviders(<AwaitingAccess />, { auth: { logout } });
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(logout).toHaveBeenCalledOnce();
  });

  it("asks for a fresh session when Check again is pressed", async () => {
    const refreshSession = vi.fn();
    renderWithProviders(<AwaitingAccess />, { auth: { refreshSession } });
    await userEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(refreshSession).toHaveBeenCalledOnce();
  });

  it("says access is not granted yet when the check finds no access", async () => {
    const refreshSession = vi.fn(async () => {});
    renderWithProviders(<AwaitingAccess />, {
      auth: { refreshSession, hasClinicAccess: false },
    });
    await userEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByText(STILL_WAITING_MESSAGE)).toBeInTheDocument();
  });

  it("links to no clinic page", () => {
    renderWithProviders(<AwaitingAccess />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
