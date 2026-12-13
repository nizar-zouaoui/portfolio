import { useContext } from "react";

import { AuthMethods } from "@nizar-repo/auth-types";
import {
  ToastContext,
  ToastProvider,
} from "@nizar-repo/toast/Context/ToastContext";
import Toasts from "@nizar-repo/toast/Toasts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { saveDraft, sendApplication } from "helpers/applicationClient";
import type { DoctorApplication } from "helpers/applications";
import { EMAIL_NOT_CONFIRMED_MESSAGE } from "helpers/emailConfirmation";
import { SESSION_STATUS } from "helpers/session-management/SessionTypes";

import { AuthProvider, useAuth } from ".";
import { deleteSession, login, signUp, updateSession } from "./sessionHandlers";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
// The page never calls the auth API itself, nor holds a token: login and
// sign-up go to this app's server (sessionHandlers), which answers what the
// page may know.
vi.mock("sdks", () => {
  throw new Error("browser code must not use the SDKs");
});
// An API error as the SDK reports it (isApiError is what generateApiMessage checks).
const { FakeApiError } = vi.hoisted(() => ({
  FakeApiError: class FakeApiError extends Error {
    constructor(public response: { status: number; data: unknown; headers?: Record<string, string> }) {
      super("Request failed");
    }
  },
}));
vi.mock("@nizar-repo/server-sdk", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isApiError: (error: unknown) => error instanceof FakeApiError,
}));

const TOO_MANY = "Too many attempts. Try again in 15 minutes.";
const tooManyAttempts = () =>
  new FakeApiError({
    status: 429,
    data: { message: TOO_MANY, timestamp: "2026-01-01T00:00:00.000Z" },
    headers: { "retry-after": "900" },
  });

vi.mock("helpers/applicationClient", () => ({
  sendApplication: vi.fn(),
  saveDraft: vi.fn(),
}));

const APPLICATION = {
  practiceName: "Smile Street",
  address: { city: "Tunis", street: "1 Rue de Rome" },
  phoneNumber: "71 000 000",
  licenceNumber: "TN-1",
};

/** What the application route answers once it stored the application. */
const SENT: DoctorApplication = {
  ...APPLICATION,
  _id: "65f0000000000000000000b1",
  userId: "0000000000000000000000a1",
  applicantEmail: "dan@example.com",
  status: "PENDING",
  roleGranted: false,
  createdAt: "2026-12-01T08:00:00.000Z",
};

vi.mock("./sessionHandlers", () => ({
  login: vi.fn(),
  signUp: vi.fn(),
  deleteSession: vi.fn(),
  updateSession: vi.fn(),
}));

/** What the server's sign-in routes answer: no token, only what the page may know. */
const answer = (email: string, username: string, emailConfirmed = true) => ({
  success: true as const,
  userData: { email, username },
  claims: {
    userId: "0000000000000000000000a1",
    email,
    username,
    role: { name: "USER", accessResources: [] },
    practiceId: null,
    emailConfirmed,
    accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
    sessionExpiresAt: null,
  },
});

const signedIn = {
  sessionStatus: SESSION_STATUS.SESSION_UPDATED as const,
  userData: { email: "ann@example.com", username: "ann" },
};
const signedOut = { sessionStatus: SESSION_STATUS.SESSION_DELETED as const, userData: null };

const Probe = () => {
  const auth = useAuth();
  return (
    <div>
      <p data-testid="email">{auth.userData?.email ?? "none"}</p>
      <p data-testid="authenticated">{String(auth.isAuthenticated)}</p>
      <p data-testid="login-error">{auth.loginError?.message ?? "none"}</p>
      <p data-testid="sign-up-error">{auth.signUpError?.message ?? "none"}</p>
      <button
        onClick={() =>
          auth.login({
            authMethod: AuthMethods.CLASSIC,
            data: { email: "ann@example.com", password: "Secret1!" },
          })
        }
      >
        login
      </button>
      <button
        onClick={() =>
          auth.classicSignUp({
            username: "ann",
            email: "ann@example.com",
            password: "Secret1!",
            verifyPassword: "Secret1!",
          })
        }
      >
        sign up
      </button>
      <button
        onClick={() =>
          auth.classicSignUp({
            username: "dan",
            email: "dan@example.com",
            password: "Secret1!",
            verifyPassword: "Secret1!",
            application: APPLICATION,
          })
        }
      >
        sign up as dentist
      </button>
      <button onClick={() => auth.logout()}>logout</button>
    </div>
  );
};

const ToastOutlet = () => {
  const context = useContext(ToastContext);
  return <Toasts toasts={context?.toasts ?? []} />;
};

const setup = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <Probe />
        </AuthProvider>
        <ToastOutlet />
      </ToastProvider>
    </QueryClientProvider>
  );
  return userEvent.setup();
};

const email = () => screen.getByTestId("email").textContent;

beforeEach(() => {
  window.localStorage.clear();
  vi.mocked(deleteSession).mockResolvedValue(new Response(null, { status: 204 }));
});

afterEach(() => {
  vi.clearAllMocks();
  document.cookie = "__Host-AUTH_STATUS=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure";
});

describe("AuthProvider", () => {
  it("shows a loader until the first session answer arrives", () => {
    vi.mocked(updateSession).mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByText("Loading")).toBeInTheDocument();
  });

  it("knows the user once the session is updated, and welcomes them", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn);
    setup();
    await waitFor(() => expect(email()).toBe("ann@example.com"));
    expect(await screen.findByText("Welcome to Dentini")).toBeInTheDocument();
  });

  it("welcomes once per sign-in, not again on the next page load", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn);
    setup();
    expect(await screen.findByText("Welcome to Dentini")).toBeInTheDocument();
    cleanup();
    setup();
    await waitFor(() => expect(email()).toBe("ann@example.com"));
    expect(screen.queryByText("Welcome to Dentini")).not.toBeInTheDocument();
  });

  it("has no user when there is no session", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedOut);
    setup();
    await waitFor(() => expect(screen.getByTestId("email")).toBeInTheDocument());
    expect(email()).toBe("none");
  });

  it("shows an error toast and still renders when the session call fails", async () => {
    vi.mocked(updateSession).mockRejectedValue(new Error("offline"));
    setup();
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(email()).toBe("none");
  });

  it("reads the signed-in state from the readable __Host-AUTH_STATUS cookie", async () => {
    document.cookie = "__Host-AUTH_STATUS=authenticated; path=/; Secure";
    vi.mocked(updateSession).mockResolvedValue(signedIn);
    setup();
    await waitFor(() => expect(screen.getByTestId("authenticated")).toHaveTextContent("true"));
  });
});

describe("AuthProvider login", () => {
  beforeEach(() => vi.mocked(updateSession).mockResolvedValue(signedOut));

  it("sends the password as typed (over TLS), never a digest of it", async () => {
    const digest = vi.spyOn(crypto.subtle, "digest");
    vi.mocked(login).mockRejectedValue(new Error("x"));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "login" }));
    await waitFor(() => expect(login).toHaveBeenCalled());
    const body = vi.mocked(login).mock.calls[0][0];
    expect(body).toEqual({ email: "ann@example.com", password: "Secret1!" });
    expect(digest).not.toHaveBeenCalled();
    digest.mockRestore();
  });

  it("creates the session and goes to the home page on success", async () => {
    vi.mocked(login).mockResolvedValue(answer("ann@example.com", "ann"));
    // once the cookies are set the server finds the session
    vi.mocked(updateSession)
      .mockResolvedValueOnce(signedOut)
      .mockResolvedValue(signedIn);
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "login" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    // The credentials go to this app's server, which keeps the tokens in
    // httpOnly cookies; the page gets the account's email and username.
    expect(login).toHaveBeenCalledWith({ email: "ann@example.com", password: "Secret1!" });
    await waitFor(() => expect(email()).toBe("ann@example.com"));
    // Nothing a script can read holds a token.
    expect(document.cookie).not.toMatch(/__Host-AUTH_SESSION|__Host-AUTH_REFRESH|API_TOKEN/);
    expect(JSON.stringify({ ...window.localStorage })).not.toMatch(/eyJ/);
    expect(JSON.stringify({ ...window.sessionStorage })).not.toMatch(/eyJ/);
  });

  it.each([
    ["/book?doctor=amira&act=65f0000000000000000000a1&at=2026-12-01T08:00:00.000Z", "/book?doctor=amira&act=65f0000000000000000000a1&at=2026-12-01T08:00:00.000Z"],
    ["https://evil.example/steal", "/"],
    ["//evil.example/steal", "/"],
    [String.raw`/\evil.example`, "/"],
  ])("after login follows the return path %s only when it is a path of this site", async (next, expected) => {
    window.history.replaceState(null, "", `/login?${new URLSearchParams({ next }).toString()}`);
    vi.mocked(login).mockResolvedValue(answer("ann@example.com", "ann"));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "login" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(expected));
    window.history.replaceState(null, "", "/");
  });

  it("keeps a refused login (429) for the form to show, without a toast", async () => {
    vi.mocked(login).mockRejectedValue(tooManyAttempts());
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "login" }));
    await waitFor(() => expect(screen.getByTestId("login-error")).not.toHaveTextContent("none"));
    // No toast: the form shows it (Components/Auth/authErrors).
    expect(screen.queryByText(TOO_MANY)).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("keeps a failed login for the form and stays on the page, without a toast", async () => {
    vi.mocked(login).mockRejectedValue(new Error("bad"));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "login" }));
    await waitFor(() => expect(screen.getByTestId("login-error")).toHaveTextContent("bad"));
    expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("AuthProvider sign-up", () => {
  beforeEach(() => vi.mocked(updateSession).mockResolvedValue(signedOut));

  it("sends the username, the email and the password as typed only", async () => {
    vi.mocked(signUp).mockRejectedValue(new Error("x"));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up" }));
    await waitFor(() => expect(signUp).toHaveBeenCalled());
    const body = vi.mocked(signUp).mock.calls[0][0];
    expect(body).toEqual({ username: "ann", email: "ann@example.com", password: "Secret1!" });
  });

  it("after a patient's sign-up follows a same-site return path", async () => {
    window.history.replaceState(null, "", "/sign-up?next=%2Fbook%3Fdoctor%3Damira");
    vi.mocked(signUp).mockResolvedValue(answer("ann@example.com", "ann"));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/book?doctor=amira"));
    window.history.replaceState(null, "", "/");
  });

  it("creates the session and goes to the home page on success", async () => {
    vi.mocked(signUp).mockResolvedValue(answer("ann@example.com", "ann"));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(signUp).toHaveBeenCalledWith({ username: "ann", email: "ann@example.com", password: "Secret1!" });
  });

  it("tells a new, unconfirmed account to check its inbox, keeping the return path", async () => {
    window.history.replaceState(null, "", "/sign-up?next=%2Fbook%3Fdoctor%3Damira");
    vi.mocked(signUp).mockResolvedValue(answer("ann@example.com", "ann", false));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up" }));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/confirm-email?next=%2Fbook%3Fdoctor%3Damira")
    );
    window.history.replaceState(null, "", "/");
  });

  it("tells a new, unconfirmed account to check its inbox (no return path)", async () => {
    vi.mocked(signUp).mockResolvedValue(answer("ann@example.com", "ann", false));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/confirm-email"));
  });

  it("keeps a refused sign-up (429) for the form to show, without a toast", async () => {
    vi.mocked(signUp).mockRejectedValue(tooManyAttempts());
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up" }));
    await waitFor(() => expect(screen.getByTestId("sign-up-error")).not.toHaveTextContent("none"));
    // No toast: the form shows it (Components/Auth/authErrors).
    expect(screen.queryByText(TOO_MANY)).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("keeps a failed sign-up for the form, without a toast", async () => {
    vi.mocked(signUp).mockRejectedValue(new Error("taken"));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up" }));
    await waitFor(() => expect(screen.getByTestId("sign-up-error")).toHaveTextContent("taken"));
    expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("AuthProvider sign-up as a dentist", () => {
  beforeEach(() => {
    vi.mocked(updateSession).mockResolvedValue(signedOut);
    vi.mocked(signUp).mockResolvedValue(answer("dan@example.com", "dan"));
  });

  it("creates the same account: the sign-up call never gets the application", async () => {
    vi.mocked(sendApplication).mockResolvedValue({ ok: true, application: SENT });
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up as dentist" }));
    await waitFor(() => expect(signUp).toHaveBeenCalled());
    const body = vi.mocked(signUp).mock.calls[0][0];
    expect(Object.keys(body).sort()).toEqual(["email", "password", "username"]);
  });

  it("sends the application after the session exists, then opens the application page", async () => {
    vi.mocked(sendApplication).mockResolvedValue({ ok: true, application: SENT });
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up as dentist" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/application"));
    expect(sendApplication).toHaveBeenCalledWith(APPLICATION);
    expect(vi.mocked(signUp).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(sendApplication).mock.invocationCallOrder[0]
    );
    expect(saveDraft).not.toHaveBeenCalled();
  });

  it("keeps the application as a draft with the reason when it could not be sent", async () => {
    vi.mocked(sendApplication).mockResolvedValue({
      ok: false,
      status: 502,
      message: "The application service could not be reached.",
    });
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up as dentist" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/application"));
    expect(saveDraft).toHaveBeenCalledWith({
      values: {
        practiceName: "Smile Street",
        address: { street: "1 Rue de Rome", postalCode: "", city: "Tunis", country: "" },
        phoneNumber: "71 000 000",
        licenceNumber: "TN-1",
      },
      message: "The application service could not be reached.",
    });
  });

  it("keeps the application for later when the address is not confirmed yet, without sending it", async () => {
    vi.mocked(signUp).mockResolvedValue(answer("dan@example.com", "dan", false));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up as dentist" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/application"));
    expect(sendApplication).not.toHaveBeenCalled();
    expect(saveDraft).toHaveBeenCalledWith(
      expect.objectContaining({ message: EMAIL_NOT_CONFIRMED_MESSAGE })
    );
  });

  it("sends no application when the account could not be created", async () => {
    vi.mocked(signUp).mockRejectedValue(new Error("taken"));
    const user = setup();
    await user.click(await screen.findByRole("button", { name: "sign up as dentist" }));
    await waitFor(() => expect(screen.getByTestId("sign-up-error")).toHaveTextContent("taken"));
    expect(sendApplication).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });
});

describe("AuthProvider logout", () => {
  it("deletes the session, forgets the user and goes home", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn);
    const user = setup();
    await waitFor(() => expect(email()).toBe("ann@example.com"));
    vi.mocked(updateSession).mockResolvedValue(signedOut);
    await user.click(screen.getByRole("button", { name: "logout" }));
    await waitFor(() => expect(email()).toBe("none"));
    expect(deleteSession).toHaveBeenCalledOnce();
    expect(push).toHaveBeenCalledWith("/");
  });
});

describe("useAuth", () => {
  it("refuses to be used outside an AuthProvider", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(
      "useAuth must be used within an AuthProvider"
    );
    error.mockRestore();
  });
});
