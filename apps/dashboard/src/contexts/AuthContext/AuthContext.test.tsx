import { useContext } from "react";

import { ACCESS_PRIVILEGE, AuthMethods, RESOURCE } from "@nizar-repo/auth-types";
import { ToastContext, ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import Toasts from "@nizar-repo/toast/Toasts";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { accessTokenExpiresAt, renewSessionOnce, sessionLost } from "sdks/sessionRenewal";
import { makeQueryClient } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { DOCTOR_PAYLOAD, makeClaims, USER_PAYLOAD } from "testing/token";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider } from ".";
import {
  deleteSession,
  login,
  LoginError,
  SESSION_STATUS,
  updateSession,
  type UpdateSessionResult,
} from "./session-management";
import useAccess from "./useAccess";
import useAuth from "./useAuth";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

// updateSession as a mock that may also answer nothing: AuthProvider copes
// with an empty answer although updateSession's own type never gives one.
const updateSessionAnswer = vi.hoisted(() =>
  vi.fn<() => Promise<UpdateSessionResult | null>>(),
);

vi.mock("./session-management", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  login: vi.fn(),
  deleteSession: vi.fn(),
  updateSession: updateSessionAnswer,
}));

const TOO_MANY = "Too many attempts. Try again in 15 minutes.";

const doctorClaims = makeClaims({ ...DOCTOR_PAYLOAD, practiceId: "0000000000000000000000a1" });
const userClaims = makeClaims(USER_PAYLOAD);

const signedIn = (claims = doctorClaims, email = "doctor@example.com") => ({
  sessionStatus: SESSION_STATUS.SESSION_UPDATED as const,
  userData: { email, username: "doctor" },
  claims,
});
const signedOut = {
  sessionStatus: SESSION_STATUS.SESSION_DELETED as const,
  userData: null,
};

const Probe = () => {
  const auth = useAuth();
  const { can, practiceId } = useAccess();
  return (
    <div>
      <p data-testid="authenticated">{String(auth.isAuthenticated)}</p>
      <p data-testid="access">{String(auth.hasClinicAccess)}</p>
      <p data-testid="email">{auth.userData?.email ?? "none"}</p>
      <p data-testid="practice">{practiceId ?? "none"}</p>
      <p data-testid="login-error">{auth.loginError ?? "none"}</p>
      <p data-testid="can-read-acts">
        {String(can({ privilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.ACTS }))}
      </p>
      <button
        onClick={() =>
          auth.login({
            authMethod: AuthMethods.CLASSIC,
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
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.mocked(deleteSession).mockResolvedValue(undefined);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("AuthProvider session refresh", () => {
  it("shows a loader until the first session answer arrives", () => {
    vi.mocked(updateSession).mockReturnValue(new Promise(() => {}));
    setup();
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(screen.queryByTestId("authenticated")).not.toBeInTheDocument();
  });

  it("signs the user in when the session is updated, with the claims the server answered", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("email")).toBe("doctor@example.com");
    expect(state("access")).toBe("true");
    expect(state("practice")).toBe("0000000000000000000000a1");
    expect(state("can-read-acts")).toBe("true");
  });

  it("signs in without clinic access when the role has none", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn(userClaims, "new@example.com"));
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("access")).toBe("false");
    expect(state("practice")).toBe("none");
    expect(state("can-read-acts")).toBe("false");
  });

  it("has no clinic access when the server answered no claims", async () => {
    vi.mocked(updateSession).mockResolvedValue({ ...signedIn(), claims: null });
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("access")).toBe("false");
  });

  it("never reads a token from a cookie or holds one", async () => {
    document.cookie = "API_TOKEN=leftover.from.before; path=/";
    vi.mocked(updateSession).mockResolvedValue(signedIn(userClaims));
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    // The leftover readable token is not used for anything.
    expect(state("access")).toBe("false");
    expect(sdkMock.mainApi.setBearerToken).not.toHaveBeenCalled();
    document.cookie = "API_TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/";
  });

  it("gives the SDKs the access token's expiry, for renewals before a call", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(accessTokenExpiresAt()).toBe(Date.parse(doctorClaims.accessTokenExpiresAt));
  });

  it("welcomes the user with a toast", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    setup();
    expect(await screen.findByText("Welcome to Dentini")).toBeInTheDocument();
  });

  it("welcomes once per sign-in, not again on the next page load", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    setup();
    expect(await screen.findByText("Welcome to Dentini")).toBeInTheDocument();
    cleanup();
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(screen.queryByText("Welcome to Dentini")).not.toBeInTheDocument();
  });

  it("stays signed out without a toast when there is no session", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedOut);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(state("access")).toBe("false");
    expect(screen.queryByText("Please sign in to continue")).not.toBeInTheDocument();
  });

  it("sends a signed-out visitor to the sign-in with the page asked for in next", async () => {
    window.history.replaceState(null, "", "/dashboard/patients?page=2");
    vi.mocked(updateSession).mockResolvedValue(signedOut);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(window.location.pathname).toBe("/dashboard/login");
    expect(new URLSearchParams(window.location.search).get("next")).toBe("/patients?page=2");
  });

  it("leaves a signed-out visitor on an open page", async () => {
    window.history.replaceState(null, "", "/dashboard/about-us");
    vi.mocked(updateSession).mockResolvedValue(signedOut);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(window.location.pathname).toBe("/dashboard/about-us");
  });

  it("stays signed out when the session answer is empty", async () => {
    // A body the type does not allow (updateSession answers a status itself).
    updateSessionAnswer.mockResolvedValue(null);
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(state("email")).toBe("none");
  });

  it("picks up a granted role when the session is refreshed again", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn(userClaims, "new@example.com"));
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("access")).toBe("false");

    vi.mocked(updateSession).mockResolvedValue(signedIn(doctorClaims, "new@example.com"));
    await user.click(screen.getByRole("button", { name: "refresh" }));
    await waitFor(() => expect(state("access")).toBe("true"));
  });

  it("follows the claims of a renewal made by an API call", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn(userClaims, "new@example.com"));
    setup();
    await waitFor(() => expect(state("access")).toBe("false"));
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => signedIn(doctorClaims) }) as Response)
    );

    await act(async () => {
      await renewSessionOnce();
    });

    await waitFor(() => expect(state("access")).toBe("true"));
  });
});

describe("AuthProvider login", () => {
  beforeEach(() => {
    vi.mocked(updateSession).mockResolvedValue(signedOut);
  });

  it("sends the email and the password as typed to the Next server, never to the auth API", async () => {
    const digest = vi.spyOn(crypto.subtle, "digest");
    vi.mocked(login).mockRejectedValue(new Error("x"));
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(login).toHaveBeenCalled());
    expect(vi.mocked(login).mock.calls[0][0]).toEqual({ email: "doctor@example.com", password: "secret" });
    expect(sdkMock.authSDK.classicSignIn).not.toHaveBeenCalled();
    expect(digest).not.toHaveBeenCalled();
  });

  it("signs in with the claims of the answer on success", async () => {
    vi.mocked(login).mockResolvedValue({
      userData: { email: "doctor@example.com", username: "doctor" },
      claims: doctorClaims,
    });
    vi.mocked(updateSession).mockResolvedValueOnce(signedOut).mockResolvedValue(signedIn());
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("access")).toBe("true");
    expect(state("email")).toBe("doctor@example.com");
    expect(state("login-error")).toBe("none");
    // Nothing a script can read holds a token.
    expect(document.cookie).not.toMatch(/__Host-AUTH_SESSION|__Host-AUTH_REFRESH|API_TOKEN/);
    expect(JSON.stringify({ ...window.localStorage })).not.toMatch(/eyJ/);
    expect(JSON.stringify({ ...window.sessionStorage })).not.toMatch(/eyJ/);
  });

  it("signs in without clinic access when the claims have no clinic role", async () => {
    vi.mocked(login).mockResolvedValue({
      userData: { email: "new@example.com", username: "new" },
      claims: userClaims,
    });
    vi.mocked(updateSession)
      .mockResolvedValueOnce(signedOut)
      .mockResolvedValue(signedIn(userClaims, "new@example.com"));
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(state("access")).toBe("false");
  });

  it("opens the page in next once signed in", async () => {
    window.history.replaceState(null, "", "/dashboard/login?next=%2Fpatients%2Fp1");
    vi.mocked(login).mockResolvedValue({
      userData: { email: "doctor@example.com", username: "doctor" },
      claims: doctorClaims,
    });
    vi.mocked(updateSession).mockResolvedValueOnce(signedOut).mockResolvedValue(signedIn());
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(window.location.pathname).toBe("/dashboard/patients/p1");
  });

  it("never follows a next to another site", async () => {
    window.history.replaceState(null, "", "/dashboard/login?next=%2F%2Fevil.example");
    vi.mocked(login).mockResolvedValue({
      userData: { email: "doctor@example.com", username: "doctor" },
      claims: doctorClaims,
    });
    vi.mocked(updateSession).mockResolvedValueOnce(signedOut).mockResolvedValue(signedIn());
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    expect(window.location.pathname).toBe("/dashboard/login");
  });

  it("gives the sign-in form the rate limit message of a refused login (429), not a toast", async () => {
    vi.mocked(login).mockRejectedValue(new LoginError(429, { message: TOO_MANY }));
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(state("login-error")).toBe(TOO_MANY));
    expect(screen.getAllByText(TOO_MANY)).toHaveLength(1);
    expect(state("authenticated")).toBe("false");
  });

  it("stays signed out and says the login did not work when the server gave no reason", async () => {
    vi.mocked(login).mockRejectedValue(new Error("bad"));
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    await user.click(screen.getByRole("button", { name: "login" }));
    await waitFor(() => expect(state("login-error")).toBe("The login did not work"));
    expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
    expect(state("authenticated")).toBe("false");
  });
});

describe("AuthProvider logout", () => {
  it("deletes the session and clears the state", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    const user = setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));
    vi.mocked(updateSession).mockResolvedValue(signedOut);
    await user.click(screen.getByRole("button", { name: "logout" }));
    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(deleteSession).toHaveBeenCalledOnce();
    expect(state("access")).toBe("false");
    expect(state("email")).toBe("none");
    expect(accessTokenExpiresAt()).toBeNull();
  });
});

describe("AuthProvider when the session ends", () => {
  it("signs out when an API call's 401 could not be fixed by a renewal", async () => {
    vi.mocked(updateSession).mockResolvedValue(signedIn());
    setup();
    await waitFor(() => expect(state("authenticated")).toBe("true"));

    act(() => sessionLost());

    await waitFor(() => expect(state("authenticated")).toBe("false"));
    expect(state("access")).toBe("false");
    await waitFor(() =>
      expect(state("login-error")).toBe("Your session has ended. Please sign in again.")
    );
    expect(screen.getAllByText("Your session has ended. Please sign in again.").length).toBeGreaterThan(1);
  });

  it("treats a renewal the auth API could not answer as signed out, without ending the session", async () => {
    vi.mocked(updateSession).mockResolvedValue({
      sessionStatus: SESSION_STATUS.SESSION_UNAVAILABLE,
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
    expect(() => render(<Probe />)).toThrow("useAuth must be used within an AuthProvider");
    error.mockRestore();
  });
});
