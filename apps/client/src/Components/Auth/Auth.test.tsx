import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginPage from "app/(app)/login/page";
import SignUpPage from "app/(app)/sign-up/page";
import { AuthContext } from "Contexts/AuthContext";
import { SignInError } from "Contexts/AuthContext/sessionHandlers";
import { describe, expect, it, vi } from "vitest";

import { findDoctor } from "helpers/doctors.server";
import { findBookingInfo } from "helpers/patientApi.server";

import { signInErrorView, signUpErrorView } from "./authErrors";
import Login from "./Login";
import SignUp from "./SignUp";

vi.mock("helpers/doctors.server", () => ({ findDoctor: vi.fn(async () => null) }));
vi.mock("helpers/patientApi.server", () => ({ findBookingInfo: vi.fn(async () => null) }));

type AuthValue = NonNullable<React.ContextType<typeof AuthContext>>;

const makeAuth = (over: Partial<AuthValue> = {}): AuthValue => ({
  isAuthenticated: false,
  claims: null,
  refreshSession: vi.fn(async () => true),
  logout: vi.fn(),
  login: vi.fn(),
  classicLoginLoading: false,
  loginError: null,
  userData: null,
  classicSignUp: vi.fn(),
  classicSignUpLoading: false,
  signUpError: null,
  ...over,
});

const withAuth = (value: AuthValue, children: React.ReactNode) => (
  <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
);

const refused = (status: number, data: unknown) => new SignInError(status, data);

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

  it("is the Welcome back card with its footer link to sign up, the return path kept", () => {
    render(withAuth(makeAuth(), <Login next="/appointments" />));
    const form = screen.getByRole("form", { name: "Welcome back" });
    expect(within(form).getByText("Sign in to your account to continue")).toBeInTheDocument();
    expect(within(form).getByText(/Don't have an account\?/)).toBeInTheDocument();
    expect(within(form).getByRole("link", { name: "Sign up here" })).toHaveAttribute(
      "href",
      "/sign-up?next=%2Fappointments"
    );
    expect(within(form).getByText("Forgot your password? Use the link above to choose a new one")).toBeInTheDocument();
  });

  it("links to the forgot-password page", () => {
    render(withAuth(makeAuth(), <Login />));
    expect(screen.getByRole("link", { name: "Forgot your password?" })).toHaveAttribute(
      "href",
      "/forgot-password"
    );
  });

  it("shows wrong details in the form, both fields marked, not as a toast (f02-01b)", () => {
    render(
      withAuth(
        makeAuth({ loginError: refused(401, { message: "Invalid email or password" }) }),
        <Login />
      )
    );
    expect(screen.getByRole("alert")).toHaveTextContent("The email address or password is not correct.");
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute("aria-invalid", "true");
  });

  it("shows the rate limit in the form's line, fields not marked", () => {
    render(
      withAuth(
        makeAuth({ loginError: refused(429, { message: "Too many attempts. Try again in 12 minutes." }) }),
        <Login />
      )
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Too many sign-in attempts. Try again in 12 minutes.");
    expect(screen.getByLabelText(/Email address/)).not.toHaveAttribute("aria-invalid");
  });
});

describe("sign-in errors in plain words", () => {
  it.each([
    [refused(422, { message: "Unprocessable Entity", fields: [{ path: "email", msg: "Invalid" }] }), "Check the email address and the password, then try again."],
    [refused(502, { message: "Signing in is not possible right now. Please try again in a moment." }), "Signing in is not possible right now. Please try again in a moment."],
    [refused(400, { message: "Request body must be JSON" }), "Signing in did not work. Please try again."],
    [new Error("network"), "Signing in did not work. Please try again."],
  ])("%s", (error, line) => {
    expect(signInErrorView(error)).toEqual({ error: line });
  });

  it("is nothing without an error", () => {
    expect(signInErrorView(null)).toEqual({});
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
    const card = screen.getByRole("region", { name: "Who are you?" });
    const list = within(card).getByRole("list", { name: "Who are you?" });
    expect(within(list).getByRole("button", { name: /I am a patient/ })).toHaveTextContent("Create your account.");
    expect(within(list).getByRole("button", { name: /I am a dentist/ })).toHaveTextContent(
      "Create your account and apply for your practice; an administrator approves it."
    );
    expect(screen.queryByRole("form")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Username/)).not.toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Sign in here" })).toHaveAttribute("href", "/login");
  });

  it("shows the account form without practice fields to a patient", async () => {
    const user = userEvent.setup();
    render(withAuth(makeAuth(), <SignUp />));
    await user.click(screen.getByRole("button", { name: /I am a patient/ }));
    expect(screen.getByRole("form", { name: "Create account" })).toBeInTheDocument();
    expect(screen.getByLabelText(/Username/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Practice name/)).not.toBeInTheDocument();
    expect(screen.getByText(/Signing up as a patient/)).toBeInTheDocument();
  });

  it("shows the account form and the practice section to a dentist", async () => {
    const user = userEvent.setup();
    render(withAuth(makeAuth(), <SignUp />));
    await user.click(screen.getByRole("button", { name: /I am a dentist/ }));
    expect(screen.getByRole("region", { name: "Your practice" })).toBeInTheDocument();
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
    expect(screen.getByLabelText(/Practice name/)).toHaveAttribute("aria-required", "true");
    expect(screen.getByLabelText(/Street/)).not.toHaveAttribute("aria-required");
  });

  it("goes back to the choice with Change", async () => {
    const user = userEvent.setup();
    render(withAuth(makeAuth(), <SignUp />));
    await user.click(screen.getByRole("button", { name: /I am a dentist/ }));
    await user.click(screen.getByRole("button", { name: "Change" }));
    expect(screen.getByRole("button", { name: /I am a patient/ })).toBeInTheDocument();
  });
});

describe("SignUp as a dentist", () => {
  const openDentist = async () => {
    const classicSignUp = vi.fn();
    const user = userEvent.setup();
    render(withAuth(makeAuth({ classicSignUp }), <SignUp />));
    await user.click(screen.getByRole("button", { name: /I am a dentist/ }));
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
    await user.click(screen.getByRole("button", { name: /I am a patient/ }));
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
    await userEvent.click(screen.getByRole("button", { name: /I am a patient/ }));
    expect(
      screen.getByRole("button", { name: "Creating account..." })
    ).toHaveAttribute("aria-busy", "true");
  });

  it("shows a taken address under the email field with a Sign in link (f01-02b)", async () => {
    const user = userEvent.setup();
    render(
      withAuth(
        makeAuth({
          signUpError: refused(400, { message: "Duplicate keys", fields: [{ path: "email", msg: "taken" }] }),
        }),
        <SignUp next="/appointments" />
      )
    );
    await user.click(screen.getByRole("button", { name: /I am a patient/ }));
    const email = screen.getByLabelText(/Email address/);
    expect(email).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This email address already has an account. Sign in or use another address."
    );
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=%2Fappointments");
    expect(screen.queryByText(/Duplicate keys/)).not.toBeInTheDocument();
  });

  it("shows the rate limit on the form's line", async () => {
    const user = userEvent.setup();
    render(
      withAuth(
        makeAuth({ signUpError: refused(429, { message: "Too many attempts. Try again in 60 minutes." }) }),
        <SignUp />
      )
    );
    await user.click(screen.getByRole("button", { name: /I am a patient/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("Too many attempts. Try again in 60 minutes.");
  });
});

describe("sign-up errors in plain words", () => {
  it("marks a taken username", () => {
    expect(
      signUpErrorView(refused(400, { message: "Duplicate keys", fields: [{ path: "username", msg: "x" }] }))
    ).toEqual({ fieldErrors: { username: "This username is taken. Choose another one." } });
  });

  it("puts the API's field checks under the fields, in the form's sentences", () => {
    expect(
      signUpErrorView(
        refused(422, {
          message: "Unprocessable Entity",
          fields: [
            { path: "email", msg: "Invalid email" },
            { path: "password", msg: "Invalid password" },
          ],
        })
      )
    ).toEqual({
      fieldErrors: {
        email: "Please enter a valid email address",
        password: "Password must be at least 8 characters long",
      },
    });
  });

  it.each([
    [refused(502, {}), "Signing in is not possible right now. Please try again in a moment."],
    [refused(403, { message: "Request refused: cross-site request check failed" }), "Something went wrong. Please try again."],
    [refused(400, { message: "Duplicate keys" }), "Something went wrong. Please try again."],
  ])("%s", (error, line) => {
    expect(signUpErrorView(error)).toEqual({ error: line });
  });
});

describe("login and sign-up pages", () => {
  it("the login page says who it is for and shows one prompt to sign up, linking to /sign-up", async () => {
    render(withAuth(makeAuth(), await LoginPage({})));
    expect(screen.getByRole("heading", { level: 1, name: "Dentini" })).toBeInTheDocument();
    expect(screen.getByText("Sign in to see your appointments or open your dashboard.")).toBeInTheDocument();
    const links = screen.getAllByRole("link", { name: /sign up/i });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/sign-up");
  });

  it("the sign-up page says who it is for and shows one prompt to sign in, linking to /login", async () => {
    render(withAuth(makeAuth(), await SignUpPage({})));
    expect(screen.getByText("Create an account to book appointments or to run your practice.")).toBeInTheDocument();
    const links = screen.getAllByRole("link", { name: /sign in/i });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/login");
  });

  it("both pages carry a same-site return path to the other one", async () => {
    const next = "/appointments?page=2";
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

  it("coming from a booking, the login page says which time it is for (f03-04)", async () => {
    vi.mocked(findDoctor).mockResolvedValueOnce({
      doctorId: "d".repeat(24),
      slug: "amira-ben-salah",
      displayName: "Amira Ben Salah",
      title: "Dr.",
      specialities: [],
      languages: [],
      practice: { name: "Cabinet", slug: "cabinet" },
    });
    vi.mocked(findBookingInfo).mockResolvedValueOnce({
      timezone: "Africa/Tunis",
      horizonDays: 30,
      acts: [{ id: "a".repeat(24), name: "Check-up", durationMinutes: 30, price: 40 }],
    });
    const next = `/book?doctor=amira-ben-salah&act=${"a".repeat(24)}&at=2026-12-17T09:30:00.000Z`;
    render(withAuth(makeAuth(), await LoginPage({ searchParams: Promise.resolve({ next }) })));
    expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByText("Sign in to book this time")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Thu 17 Dec 2026, 10:30, Check-up with Dr. Amira Ben Salah. You come back to this choice afterwards."
      )
    ).toBeInTheDocument();
  });

  it("from a booking whose dentist cannot be read, it still names the time", async () => {
    const next = `/book?doctor=amira-ben-salah&act=${"a".repeat(24)}&at=2026-12-17T09:30:00.000Z`;
    render(withAuth(makeAuth(), await LoginPage({ searchParams: Promise.resolve({ next }) })));
    expect(screen.getByText("Thu 17 Dec 2026, 10:30. You come back to this choice afterwards.")).toBeInTheDocument();
  });
});
