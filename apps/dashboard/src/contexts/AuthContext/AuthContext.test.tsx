import { useContext } from "react";

import { ToastContext, ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import Toasts from "@nizar-repo/toast/Toasts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Api from "sdks";
import { sessionLost } from "sdks/sessionRenewal";
import { makeQueryClient } from "testing/render";
import {
  DOCTOR_PAYLOAD,
  makeToken,
  USER_PAYLOAD,
} from "testing/token";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from ".";
import {
  createSession,
  deleteSession,
  getCookie,
  SESSION_STATUS,
  updateSession,
} from "./session-management";
import useAuth from "./useAuth";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());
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

vi.mock("./session-management", () => ({
  createSession: vi.fn(),
  deleteSession: vi.fn(),
  updateSession: vi.fn(),
  getCookie: vi.fn(),
  SESSION_STATUS: {
    SESSION_UPDATED: "SESSION_UPDATED",
    SESSION_DELETED: "SESSION_DELETED",
    SESSION_UNAVAILABLE: "SESSION_UNAVAILABLE",
  },
}));

const REFRESH = "0123456789abcdef01234567.refresh-secret";
const tokensFor = (accessToken: string, email: string) => ({
  accessToken,
  accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
  refreshToken: REFRESH,
  refreshTokenExpiresAt: "2030-01-31T00:00:00.000Z",
  email,
  username: email.split("@")[0],
});

const doctorToken = makeToken(DOCTOR_PAYLOAD);
const userToken = makeToken(USER_PAYLOAD);

const signedIn = (email = "doctor@example.com") => ({
  sessionStatus: SESSION_STATUS.SESSION_UPDATED as const,
  userData: { email, username: "doctor" },
});
const signedOut = {
  sessionStatus: SESSION_STATUS.SESSION_DELETED as const,
  userData: null,
};

const Probe = () => {
  const auth = useAuth();
  return (
    <div>
      <p data-testid="authenticated">{String(auth.isAuthenticated)}</p>
      <p data-testid="access">{String(auth.hasClinicAccess)}</p>
      <p data-testid="email">{auth.userData?.email ?? "none"}</p>
      <p data-testid="loading">{String(auth.classicLoginLoading)}</p>
      <button
        onClick={() =>
          auth.login({
            authMethod: "CLASSIC" as never,
            data: { email: "doctor@example.com", password: "secret" },
          })
        }
      >
        login
      </button>
      <button onClick={() => auth.logout()}>logout</button>
      <button onClick={() => auth.refreshSession()}>refresh</button>
    </div>
  );
};

const ToastOutlet = () => {
  const context = useContext(ToastContext);
  return <Toasts toasts={context?.toasts ?? []} />;
};

const setup = () => {
  const queryClient = makeQueryClient();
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

const state = (id: string) => screen.getByTestId(id).textContent;

beforeEach(() => {
  vi.mocked(createSession).mockResolvedValue(true);
  vi.mocked(deleteSession).mockResolvedValue(undefined);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("AuthProvider session refresh", () => {
  it("shows a loader until the first session answer arrives", () => {
    vi.mocked(updateSession).mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(screen.queryByTestId("authenticated")).not.toBeInTheDocument();
  });

  it("signs the user in when the session is updated", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    vi.mocked(getCookie).mockReturnValue(doctorToken);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("email")).toBe("doctor@example.com");
  });

  it("gives clinic access to a role that can read all patients", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    vi.mocked(getCookie).mockReturnValue(doctorToken);
    setup();
    await waitFor(() => expect(state("access")).toBe("true"));
  });

  it("signs in without clinic access when the role has none", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn("new@example.com"));
    vi.mocked(getCookie).mockReturnValue(userToken);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("access")).toBe("false");
    expect(state("email")).toBe("new@example.com");
  });

  it("has no clinic access when the token cookie is missing", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    vi.mocked(getCookie).mockReturnValue(null);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("access")).toBe("false");
  });

  it("reads the token from the readable API_TOKEN cookie", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    vi.mocked(getCookie).mockReturnValue(doctorToken);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(getCookie).toHaveBeenCalledWith("API_TOKEN");
  });

  it("updates the bearer token of the SDK after a refresh", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    vi.mocked(getCookie).mockReturnValue(doctorToken);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(Api.updateApiToken).toHaveBeenCalled();
  });

  it("welcomes the user with a toast", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    vi.mocked(getCookie).mockReturnValue(doctorToken);
    setup();
    expect(await screen.findByText("Welcome to Dentini")).toBeInTheDocument();
  });

  it("stays signed out and asks to sign in when there is no session", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedOut);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(state("access")).toBe("false");
    expect(await screen.findByText("Please sign in to continue")).toBeInTheDocument();
  });

  it("stays signed out when the session answer is empty", async () => {
    vi.mocked(updateSession).mockResolvedValue(null as never);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(state("email")).toBe("none");
  });

  it("picks up a granted role when the session is refreshed again", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn("new@example.com"));
    vi.mocked(getCookie).mockReturnValue(userToken);
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("access")).toBe("false");

    vi.mocked(getCookie).mockReturnValue(doctorToken);
    await user.click(screen.getByRole("button", { name: "refresh" }));
    await waitFor(() => expect(state("access")).toBe("true"));
  });
});

describe("AuthProvider login", () => {
  beforeEach(() => {
    vi.mocked(updateSession).mockResolvedValue(signedOut);
  });

  it("sends the password as typed (over TLS), never a digest of it", async () => {
    const digest = vi.spyOn(crypto.subtle, "digest");
    vi.mocked(Api.authSDK.classicSignIn).mockRejectedValue(new Error("x"));
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(Api.authSDK.classicSignIn).toHaveBeenCalled());
    const body = vi.mocked(Api.authSDK.classicSignIn).mock.calls[0][0].body;
    expect(body).toEqual({ email: "doctor@example.com", password: "secret" });
    expect(digest).not.toHaveBeenCalled();
  });

  it("creates the session and signs in on success", async () => {
    vi.mocked(Api.authSDK.classicSignIn).mockResolvedValue(tokensFor(doctorToken, "doctor@example.com"));
    // after the login the server finds the new session cookies
    vi.mocked(updateSession)
      .mockResolvedValueOnce(signedOut)
      .mockResolvedValue(signedIn());
    vi.mocked(getCookie).mockReturnValue(doctorToken);
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(createSession).toHaveBeenCalledWith(tokensFor(doctorToken, "doctor@example.com"));
    expect(state("access")).toBe("true");
    expect(state("email")).toBe("doctor@example.com");
    // Nothing a script can read keeps the refresh token.
    expect(document.cookie).not.toContain(REFRESH);
    expect(JSON.stringify({ ...window.localStorage })).not.toContain(REFRESH);
    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain(REFRESH);
    expect(document.body.innerHTML).not.toContain(REFRESH);
  });

  it("stays signed out with an error when the session cannot be started", async () => {
    vi.mocked(Api.authSDK.classicSignIn).mockResolvedValue(tokensFor(doctorToken, "doctor@example.com"));
    vi.mocked(createSession).mockResolvedValue(false);
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(state("authenticated")).toBe("false");
  });

  it("signs in without clinic access when the token has no clinic role", async () => {
    vi.mocked(Api.authSDK.classicSignIn).mockResolvedValue(tokensFor(userToken, "new@example.com"));
    vi.mocked(updateSession)
      .mockResolvedValueOnce(signedOut)
      .mockResolvedValue(signedIn("new@example.com"));
    vi.mocked(getCookie).mockReturnValue(userToken);
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("access")).toBe("false");
  });

  it("shows the rate limit message of a refused login (429)", async () => {
    vi.mocked(Api.authSDK.classicSignIn).mockRejectedValue(tooManyAttempts());
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    expect(await screen.findByText(TOO_MANY)).toBeInTheDocument();
    expect(state("authenticated")).toBe("false");
    expect(createSession).not.toHaveBeenCalled();
  });

  it("stays signed out and shows an error toast when the login fails", async () => {
    vi.mocked(Api.authSDK.classicSignIn).mockRejectedValue(new Error("bad"));
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(state("authenticated")).toBe("false");
    expect(createSession).not.toHaveBeenCalled();
  });
});

describe("AuthProvider logout", () => {
  it("deletes the session and clears the state", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    vi.mocked(getCookie).mockReturnValue(doctorToken);
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    // once the cookies are gone the server no longer finds a session
    vi.mocked(updateSession).mockResolvedValue(signedOut);
    await user.click(screen.getByRole("button", { name: "logout" }));
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(deleteSession).toHaveBeenCalledOnce();
    expect(state("access")).toBe("false");
    expect(state("email")).toBe("none");
  });
});

describe("AuthProvider when the session ends", () => {
  it("signs out when an API call's 401 could not be fixed by a renewal", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    vi.mocked(getCookie).mockReturnValue(doctorToken);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));

    act(() => sessionLost());

    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(state("access")).toBe("false");
    expect(await screen.findByText("Your session has ended. Please sign in again.")).toBeInTheDocument();
  });

  it("treats a renewal the auth API could not answer as signed out, without ending the session", async () => {
    vi.mocked(updateSession).mockResolvedValue({
      sessionStatus: "SESSION_UNAVAILABLE" as never,
      userData: null,
    });
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(deleteSession).not.toHaveBeenCalled();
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
