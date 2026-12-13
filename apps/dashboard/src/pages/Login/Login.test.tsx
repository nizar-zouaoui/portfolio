import { screen } from "@testing-library/react";
import { renderWithProviders } from "testing/render";
import { describe, expect, it, vi } from "vitest";

import Login from ".";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const signedOut = { isAuthenticated: false, hasClinicAccess: false, userData: null };

describe("Login page", () => {
  it("names the page and offers the sign-in tips", () => {
    renderWithProviders(<Login />, { route: "/login", auth: signedOut });
    expect(
      screen.getByRole("heading", { level: 1, name: "Sign in to the dashboard" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Sign-in tips:")).toBeInTheDocument();
    expect(screen.getByText("Password is case-sensitive")).toBeInTheDocument();
  });

  it("links to the patient site and its sign-up", () => {
    renderWithProviders(<Login />, { route: "/login", auth: signedOut });
    expect(
      screen.getByRole("link", { name: "Go to the patient site" }),
    ).toHaveAttribute("href", `${window.location.origin}/`);
    expect(screen.getByRole("link", { name: "Sign up here" })).toHaveAttribute(
      "href",
      `${window.location.origin}/sign-up`,
    );
  });

  it("shows the refused login's message in the form", () => {
    renderWithProviders(<Login />, {
      route: "/login",
      auth: { ...signedOut, loginError: "Invalid email or password" },
    });
    expect(screen.getByText("Invalid email or password")).toBeInTheDocument();
  });
});
