import { renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import usePageHeader from "contexts/PageHeaderContext/usePageHeader";
import usePageHeaderInit from "contexts/PageHeaderContext/usePageHeaderInit";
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
      "/patients"
    );
    expect(screen.getByRole("link", { name: "Acts" })).toHaveAttribute(
      "href",
      "/acts"
    );
  });

  it("offers a sign-in link to a visitor who is not signed in", () => {
    renderWithProviders(<Home />, {
      auth: { isAuthenticated: false, hasClinicAccess: false },
    });
    expect(
      screen.getByRole("link", { name: "Sign in to continue" })
    ).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("link", { name: "Patients" })).not.toBeInTheDocument();
  });
});

describe("AboutUs", () => {
  it("describes the application", () => {
    renderWithProviders(<AboutUs />);
    expect(screen.getByRole("heading", { name: "About Dentini" })).toBeInTheDocument();
  });
});

describe("Login page", () => {
  it("shows the sign-in form and sends the credentials to login", async () => {
    const login = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<Login />, { auth: { login } });
    await user.type(screen.getByLabelText(/Email Address/), "doctor@example.com");
    await user.type(screen.getByLabelText(/^Password/), "secret");
    await user.click(screen.getByRole("button", { name: "Sign In" }));
    expect(login).toHaveBeenCalledWith({
      authMethod: "CLASSIC",
      data: { email: "doctor@example.com", password: "secret" },
    });
  });

  it("links to the client's forgot-password page (same site, outside the dashboard)", () => {
    renderWithProviders(<Login />);
    expect(screen.getByRole("link", { name: "Forgot your password?" })).toHaveAttribute(
      "href",
      "/forgot-password"
    );
  });

  it("disables the button while the login runs", () => {
    renderWithProviders(<Login />, { auth: { classicLoginLoading: true } });
    expect(screen.getByRole("button", { name: "Signing In..." })).toBeDisabled();
  });
});

describe("PageHeader context", () => {
  it("refuses to be read outside a provider", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => usePageHeader())).toThrow(
      "usePageHeader must be used within a PageHeaderProvider"
    );
    error.mockRestore();
  });

  it("stores the title and description a page sets", () => {
    const { result } = renderHook(
      () => {
        usePageHeaderInit({ title: "Acts", description: "All acts" });
        return usePageHeader();
      },
      {
        wrapper: ({ children }) => (
          <PageHeaderWrapper>{children}</PageHeaderWrapper>
        ),
      }
    );
    expect(result.current.title).toBe("Acts");
    expect(result.current.description).toBe("All acts");
  });
});

import type { ReactNode } from "react";

import { PageHeaderProvider } from "contexts/PageHeaderContext";

const PageHeaderWrapper = ({ children }: { children: ReactNode }) => (
  <PageHeaderProvider>{children}</PageHeaderProvider>
);
