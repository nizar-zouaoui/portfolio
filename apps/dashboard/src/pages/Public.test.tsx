import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "testing/render";
import { describe, expect, it, vi } from "vitest";

import AboutUs from "./AboutUs";
import Home from "./Home";
import Login from "./Login";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

describe("Home", () => {
  it("offers the clinic pages to an account with access", () => {
    renderWithProviders(<Home />, { auth: { hasClinicAccess: true } });
    expect(screen.getByRole("link", { name: "Patients" })).toHaveAttribute(
      "href",
      "/patients",
    );
    expect(screen.getByRole("link", { name: "Acts" })).toHaveAttribute(
      "href",
      "/acts",
    );
  });

  it("offers a sign-in link to a visitor who is not signed in", () => {
    renderWithProviders(<Home />, {
      auth: { isAuthenticated: false, hasClinicAccess: false },
    });
    expect(
      screen.getByRole("link", { name: "Sign in to continue" }),
    ).toHaveAttribute("href", "/login");
    expect(
      screen.queryByRole("link", { name: "Patients" }),
    ).not.toBeInTheDocument();
  });
});

describe("AboutUs", () => {
  it("describes the application", () => {
    renderWithProviders(<AboutUs />);
    expect(
      screen.getByRole("heading", { level: 1, name: "About us" }),
    ).toBeInTheDocument();
  });
});

describe("Login page", () => {
  it("shows the sign-in form and sends the credentials to login", async () => {
    const login = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<Login />, { auth: { login } });
    await user.type(
      screen.getByLabelText(/Email address/),
      "doctor@example.com",
    );
    await user.type(screen.getByLabelText(/^Password/), "secret");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(login).toHaveBeenCalledWith({
      authMethod: "CLASSIC",
      data: { email: "doctor@example.com", password: "secret" },
    });
  });

  it("links to the client's forgot-password page (same site, outside the dashboard)", () => {
    renderWithProviders(<Login />);
    expect(
      screen.getByRole("link", { name: "Forgot your password?" }),
    ).toHaveAttribute("href", "/forgot-password");
  });

  it("marks the button busy while the login runs", () => {
    renderWithProviders(<Login />, { auth: { classicLoginLoading: true } });
    expect(
      screen.getByRole("button", { name: "Signing in..." }),
    ).toHaveAttribute("aria-busy", "true");
  });
});
