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
  claims: null,
  refreshSession: vi.fn(async () => true),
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
    await user.type(screen.getByLabelText(/Email address/), "ann@example.com");
    await user.type(screen.getByLabelText(/^Password/), "short");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(login).toHaveBeenCalledWith({
      authMethod: "CLASSIC",
      data: { email: "ann@example.com", password: "short" },
    });
  });

  it("is busy while the login runs", () => {
    render(withAuth(makeAuth({ classicLoginLoading: true }), <Login />));
    expect(screen.getByRole("button", { name: "Signing in..." })).toHaveAttribute("aria-busy", "true");
  });

  it("does not repeat the sign-up prompt the page already shows", () => {
    render(withAuth(makeAuth(), <Login />));
    expect(screen.queryByText(/New here/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /sign up/i })).not.toBeInTheDocument();
  });

  it("links to the forgot-password page", () => {
    render(withAuth(makeAuth(), <Login />));
    expect(screen.getByRole("link", { name: "Forgot your password?" })).toHaveAttribute(
      "href",
      "/forgot-password"
    );
  });
});

const fillAccount = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText(/Username/), "dan_o");
  await user.type(screen.getByLabelText(/Email address/), "dan@example.com");
  await user.type(screen.getByLabelText(/^Password/), "Secret1!");
  await user.type(screen.getByLabelText(/Confirm password/), "Secret1!");
};

describe("SignUp choice", () => {
  it("starts with the choice between patient and dentist, and no form", () => {
    render(withAuth(makeAuth(), <SignUp />));
    expect(screen.getByRole("heading", { name: "Who are you?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "I am a patient" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "I am a dentist" })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Username/)).not.toBeInTheDocument();
  });

  it("shows the account form without practice fields to a patient", async () => {
    const user = userEvent.setup();
    render(withAuth(makeAuth(), <SignUp />));
    await user.click(screen.getByRole("button", { name: "I am a patient" }));
    expect(screen.getByLabelText(/Username/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Practice name/)).not.toBeInTheDocument();
    expect(screen.getByText(/Signing up as a patient/)).toBeInTheDocument();
  });

  it("shows the account form and the practice fields to a dentist", async () => {
    const user = userEvent.setup();
    render(withAuth(makeAuth(), <SignUp />));
    await user.click(screen.getByRole("button", { name: "I am a dentist" }));
    for (const label of [
      /Username/,
      /Practice name/,
      /City/,
      /Street/,
      /Postal code/,
      /Country/,
      /Phone number/,
      /Licence number/,
    ])
      expect(screen.getByLabelText(label)).toBeInTheDocument();
  });

  it("goes back to the choice with Change", async () => {
    const user = userEvent.setup();
    render(withAuth(makeAuth(), <SignUp />));
    await user.click(screen.getByRole("button", { name: "I am a dentist" }));
    await user.click(screen.getByRole("button", { name: "Change" }));
    expect(screen.getByRole("button", { name: "I am a patient" })).toBeInTheDocument();
  });
});

describe("SignUp as a dentist", () => {
  const openDentist = async () => {
    const classicSignUp = vi.fn();
    const user = userEvent.setup();
    render(withAuth(makeAuth({ classicSignUp }), <SignUp />));
    await user.click(screen.getByRole("button", { name: "I am a dentist" }));
    return { user, classicSignUp };
  };

  it("sends the account with the trimmed application, empty optional parts left out", async () => {
    const { user, classicSignUp } = await openDentist();
    await fillAccount(user);
    await user.type(screen.getByLabelText(/Practice name/), " Smile Street ");
    await user.type(screen.getByLabelText(/City/), "Tunis");
    await user.type(screen.getByLabelText(/Street/), "1 Rue de Rome");
    await user.type(screen.getByLabelText(/Phone number/), "+216 71 000 000");
    await user.type(screen.getByLabelText(/Licence number/), "TN-1");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(classicSignUp).toHaveBeenCalledWith({
      username: "dan_o",
      email: "dan@example.com",
      password: "Secret1!",
      verifyPassword: "Secret1!",
      application: {
        practiceName: "Smile Street",
        address: { city: "Tunis", street: "1 Rue de Rome" },
        phoneNumber: "+216 71 000 000",
        licenceNumber: "TN-1",
      },
    });
  });

  it("asks for the required practice fields with the API's rules", async () => {
    const { user, classicSignUp } = await openDentist();
    await fillAccount(user);
    await user.type(screen.getByLabelText(/Phone number/), "call me");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Practice name is required")).toBeInTheDocument();
    expect(screen.getByText("City is required")).toBeInTheDocument();
    expect(screen.getByText("Licence number is required")).toBeInTheDocument();
    expect(
      screen.getByText("Enter a phone number: 3 to 30 digits, spaces and + ( ) - .")
    ).toBeInTheDocument();
    expect(classicSignUp).not.toHaveBeenCalled();
  });

  it("refuses a practice name longer than the API allows", async () => {
    const { user, classicSignUp } = await openDentist();
    await fillAccount(user);
    await user.type(screen.getByLabelText(/Practice name/), "x".repeat(101));
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(
      await screen.findByText("Practice name must not exceed 100 characters")
    ).toBeInTheDocument();
    expect(classicSignUp).not.toHaveBeenCalled();
  });
});

describe("SignUp component", () => {
  it("sends the new account to classicSignUp", async () => {
    const classicSignUp = vi.fn();
    const user = userEvent.setup();
    render(withAuth(makeAuth({ classicSignUp }), <SignUp />));
    await user.click(screen.getByRole("button", { name: "I am a patient" }));
    await user.type(screen.getByLabelText(/Username/), "ann_o");
    await user.type(screen.getByLabelText(/Email address/), "ann@example.com");
    await user.type(screen.getByLabelText(/^Password/), "Secret1!");
    await user.type(screen.getByLabelText(/Confirm password/), "Secret1!");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(classicSignUp).toHaveBeenCalledWith({
      username: "ann_o",
      email: "ann@example.com",
      password: "Secret1!",
      verifyPassword: "Secret1!",
    });
  });

  it("is busy while the account is created", async () => {
    render(withAuth(makeAuth({ classicSignUpLoading: true }), <SignUp />));
    await userEvent.click(screen.getByRole("button", { name: "I am a patient" }));
    expect(
      screen.getByRole("button", { name: "Creating account..." })
    ).toHaveAttribute("aria-busy", "true");
  });

  it("does not repeat the sign-in prompt the page already shows", () => {
    render(withAuth(makeAuth(), <SignUp />));
    expect(screen.queryByText(/Already have an account/)).not.toBeInTheDocument();
    expect(screen.queryByText("Sign in here")).not.toBeInTheDocument();
  });
});

describe("login and sign-up pages", () => {
  it("the login page shows one prompt to sign up, linking to /sign-up", async () => {
    render(withAuth(makeAuth(), await LoginPage({})));
    const links = screen.getAllByRole("link", { name: /sign up/i });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/sign-up");
  });

  it("the sign-up page shows one prompt to sign in, linking to /login", async () => {
    render(withAuth(makeAuth(), await SignUpPage({})));
    const links = screen.getAllByRole("link", { name: /sign in/i });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/login");
  });

  it("both pages carry a same-site return path to the other one", async () => {
    const next = "/book?doctor=amira&act=a1";
    render(withAuth(makeAuth(), await LoginPage({ searchParams: Promise.resolve({ next }) })));
    expect(screen.getByRole("link", { name: /sign up/i })).toHaveAttribute(
      "href",
      `/sign-up?next=${encodeURIComponent(next)}`
    );
    render(withAuth(makeAuth(), await SignUpPage({ searchParams: Promise.resolve({ next }) })));
    expect(screen.getByRole("link", { name: /sign in/i })).toHaveAttribute(
      "href",
      `/login?next=${encodeURIComponent(next)}`
    );
  });

  it("both pages drop an off-site return path", async () => {
    const next = "https://evil.example/";
    render(withAuth(makeAuth(), await LoginPage({ searchParams: Promise.resolve({ next }) })));
    expect(screen.getByRole("link", { name: /sign up/i })).toHaveAttribute("href", "/sign-up");
  });
});
