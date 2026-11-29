import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginPage from "app/(app)/login/page";
import SignUpPage from "app/(app)/sign-up/page";
import { AuthContext } from "Contexts/AuthContext";
import { describe, expect, it, vi } from "vitest";

import Login from "./Login";
import SignUp from "./SignUp";

type AuthValue = NonNullable<React.ContextType<typeof AuthContext>>;

const makeAuth = (over: Partial<AuthValue> = {}): AuthValue => ({
  isAuthenticated: false,
  logout: vi.fn(),
  login: vi.fn(),
  classicLoginLoading: false,
  userData: null,
  classicSignUp: vi.fn(),
  classicSignUpLoading: false,
  ...over,
});

const withAuth = (value: AuthValue, children: React.ReactNode) => (
  <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
);

describe("Login component", () => {
  it("sends the credentials to login with the classic method", async () => {
    const login = vi.fn();
    const user = userEvent.setup();
    render(withAuth(makeAuth({ login }), <Login />));
    await user.type(screen.getByLabelText(/Email Address/), "ann@example.com");
    await user.type(screen.getByLabelText(/^Password/), "short");
    await user.click(screen.getByRole("button", { name: "Sign In" }));
    expect(login).toHaveBeenCalledWith({
      authMethod: "CLASSIC",
      data: { email: "ann@example.com", password: "short" },
    });
  });

  it("is busy while the login runs", () => {
    render(withAuth(makeAuth({ classicLoginLoading: true }), <Login />));
    expect(screen.getByRole("button", { name: "Signing In..." })).toBeDisabled();
  });

  it("does not repeat the sign-up prompt the page already shows", () => {
    render(withAuth(makeAuth(), <Login />));
    expect(screen.queryByText(/New here/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /sign up/i })).not.toBeInTheDocument();
  });
});

describe("SignUp component", () => {
  it("sends the new account to classicSignUp", async () => {
    const classicSignUp = vi.fn();
    const user = userEvent.setup();
    render(withAuth(makeAuth({ classicSignUp }), <SignUp />));
    await user.type(screen.getByLabelText(/Username/), "ann_o");
    await user.type(screen.getByLabelText(/Email Address/), "ann@example.com");
    await user.type(screen.getByLabelText(/^Password/), "Secret1!");
    await user.type(screen.getByLabelText(/Confirm Password/), "Secret1!");
    await user.click(screen.getByRole("button", { name: "Create Account" }));
    expect(classicSignUp).toHaveBeenCalledWith({
      username: "ann_o",
      email: "ann@example.com",
      password: "Secret1!",
      verifyPassword: "Secret1!",
    });
  });

  it("is busy while the account is created", () => {
    render(withAuth(makeAuth({ classicSignUpLoading: true }), <SignUp />));
    expect(
      screen.getByRole("button", { name: "Creating Account..." })
    ).toBeDisabled();
  });

  it("does not repeat the sign-in prompt the page already shows", () => {
    render(withAuth(makeAuth(), <SignUp />));
    expect(screen.queryByText(/Already have an account/)).not.toBeInTheDocument();
    expect(screen.queryByText("Sign in here")).not.toBeInTheDocument();
  });
});

describe("login and sign-up pages", () => {
  it("the login page shows one prompt to sign up, linking to /sign-up", () => {
    render(withAuth(makeAuth(), <LoginPage />));
    const links = screen.getAllByRole("link", { name: /sign up/i });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/sign-up");
  });

  it("the sign-up page shows one prompt to sign in, linking to /login", () => {
    render(withAuth(makeAuth(), <SignUpPage />));
    const links = screen.getAllByRole("link", { name: /sign in/i });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/login");
  });
});
