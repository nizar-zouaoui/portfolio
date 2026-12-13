import { useContext } from "react";

import { ToastContext, ToastProvider } from "@nizar-repo/toast/Context/ToastContext";
import Toasts from "@nizar-repo/toast/Toasts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ApplicationPage from "app/(app)/application/page";
import { AuthContext } from "Contexts/AuthContext";
import { updateSession } from "Contexts/AuthContext/sessionHandlers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DRAFT_KEY } from "helpers/applicationClient";
import { EMAIL_NOT_CONFIRMED_MESSAGE } from "helpers/emailConfirmation";
import { goTo } from "helpers/navigation";
import { SESSION_STATUS } from "helpers/session-management/SessionTypes";

import Application from ".";

vi.mock("helpers/navigation", () => ({ goTo: vi.fn() }));
vi.mock("Contexts/AuthContext/sessionHandlers", () => ({ updateSession: vi.fn() }));

const sent = {
  practiceName: "Smile Street",
  address: { street: "1 Rue de Rome", postalCode: "1000", city: "Tunis", country: "Tunisia" },
  phoneNumber: "+216 71 000 000",
  licenceNumber: "TN-1",
};

const application = (over: Record<string, unknown> = {}) => ({
  _id: "a1",
  userId: "u1",
  applicantEmail: "dan@example.com",
  status: "PENDING",
  roleGranted: false,
  createdAt: "2026-11-30T10:00:00.000Z",
  ...sent,
  ...over,
});

type Route = { status?: number; body: unknown };

/**
 * fetch as /api/application answers: GET with `mine` (one answer per call,
 * the last repeating), POST with `post`.
 */
const serve = ({ mine, post }: { mine: Route[]; post?: Route }) => {
  const answers = [...mine];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url !== "/api/application") throw new Error(`unexpected ${url}`);
    const route = init?.method === "POST" ? post! : (answers.length > 1 ? answers.shift()! : answers[0]);
    return new Response(JSON.stringify(route.body), { status: route.status ?? 200 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

const mine = (applications: unknown[], hasDashboardAccess = false): Route => ({
  body: { applications, hasDashboardAccess },
});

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
        <Application />
        <ToastOutlet />
      </ToastProvider>
    </QueryClientProvider>
  );
  return userEvent.setup();
};

const fillForm = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText(/Practice name/), "Smile Street");
  await user.type(screen.getByLabelText(/City/), "Tunis");
  await user.type(screen.getByLabelText(/Phone number/), "71 000 000");
  await user.type(screen.getByLabelText(/Licence number/), "TN-1");
};

const postedBody = (fetchMock: ReturnType<typeof serve>) => {
  const call = fetchMock.mock.calls.find(([, init]) => init?.method === "POST");
  return JSON.parse(String(call![1]!.body));
};

beforeEach(() => window.sessionStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Application page without an application", () => {
  it("shows the form, and sends it through /api/application", async () => {
    const fetchMock = serve({
      mine: [mine([]), mine([application()])],
      post: { status: 201, body: application() },
    });
    const user = setup();

    expect(await screen.findByRole("heading", { name: "Apply as a dentist" })).toBeInTheDocument();
    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Send application" }));

    expect(await screen.findByText("Application sent")).toBeInTheDocument();
    expect(postedBody(fetchMock)).toEqual({
      practiceName: "Smile Street",
      address: { city: "Tunis" },
      phoneNumber: "71 000 000",
      licenceNumber: "TN-1",
    });
    // The page reloads and shows the new state.
    expect(
      await screen.findByRole("heading", { name: "Your application is under review" })
    ).toBeInTheDocument();
  });

  it("shows the API's refusal next to the form", async () => {
    serve({
      mine: [mine([])],
      post: {
        status: 409,
        body: { message: "You already have a pending application" },
      },
    });
    const user = setup();
    await screen.findByRole("heading", { name: "Apply as a dentist" });
    await fillForm(user);

    await user.click(screen.getByRole("button", { name: "Send application" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You already have a pending application"
    );
  });

  it("puts the API's field checks under their fields (P16)", async () => {
    serve({
      mine: [mine([])],
      post: {
        status: 422,
        body: { message: "Validation failed", fields: [{ path: "phoneNumber", msg: "Invalid value" }] },
      },
    });
    const user = setup();
    await screen.findByRole("heading", { name: "Apply as a dentist" });
    await fillForm(user);
    await user.click(screen.getByRole("button", { name: "Send application" }));

    expect(
      await screen.findByText("Enter a phone number: 3 to 30 digits, spaces and + ( ) - .")
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Phone number/)).toHaveAttribute("aria-invalid", "true");
    expect(screen.queryByText(/Validation failed/)).not.toBeInTheDocument();
  });

  it("checks the fields before sending", async () => {
    const fetchMock = serve({ mine: [mine([])] });
    const user = setup();
    await screen.findByRole("heading", { name: "Apply as a dentist" });

    await user.click(screen.getByRole("button", { name: "Send application" }));

    expect(await screen.findByText("Practice name is required")).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === "POST")).toBe(false);
  });
});

describe("Application page after a failed sign-up send", () => {
  it("shows the draft pre-filled with the reason, and sends it again", async () => {
    window.sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        values: { ...sent, address: { ...sent.address } },
        message: "The application service could not be reached.",
      })
    );
    const fetchMock = serve({
      mine: [mine([]), mine([application()])],
      post: { status: 201, body: application() },
    });
    const user = setup();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your account was created, but your application could not be sent: The application service could not be reached."
    );
    expect(screen.getByLabelText(/Practice name/)).toHaveValue("Smile Street");
    expect(screen.getByLabelText(/Licence number/)).toHaveValue("TN-1");

    await user.click(screen.getByRole("button", { name: "Send again" }));

    expect(postedBody(fetchMock)).toEqual(sent);
    expect(
      await screen.findByRole("heading", { name: "Your application is under review" })
    ).toBeInTheDocument();
    expect(window.sessionStorage.getItem(DRAFT_KEY)).toBeNull();
  });

  it("drops a stale draft once an application exists", async () => {
    window.sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ values: sent, message: "lost" })
    );
    serve({ mine: [mine([application()])] });
    setup();

    expect(
      await screen.findByRole("heading", { name: "Your application is under review" })
    ).toBeInTheDocument();
    await waitFor(() => expect(window.sessionStorage.getItem(DRAFT_KEY)).toBeNull());
  });
});

describe("Application page states", () => {
  it("PENDING: under review, with the submitted details", async () => {
    serve({ mine: [mine([application()])] });
    setup();

    expect(
      await screen.findByRole("heading", { name: "Your application is under review" })
    ).toBeInTheDocument();
    for (const text of ["Smile Street", "1 Rue de Rome", "1000", "Tunis", "Tunisia", "+216 71 000 000", "TN-1"])
      expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Send/ })).not.toBeInTheDocument();
  });

  it("REJECTED: the reason, and the form pre-filled to apply again", async () => {
    const fetchMock = serve({
      mine: [mine([application({ status: "REJECTED", rejectionReason: "Licence not found" })])],
      post: { status: 201, body: application({ _id: "a2" }) },
    });
    const user = setup();

    expect(
      await screen.findByRole("heading", { name: "Your application was rejected" })
    ).toBeInTheDocument();
    expect(screen.getByText("Licence not found")).toBeInTheDocument();
    expect(screen.getByLabelText(/Practice name/)).toHaveValue("Smile Street");

    await user.clear(screen.getByLabelText(/Licence number/));
    await user.type(screen.getByLabelText(/Licence number/), "TN-2");
    await user.click(screen.getByRole("button", { name: "Send again" }));

    await waitFor(() => expect(postedBody(fetchMock).licenceNumber).toBe("TN-2"));
  });

  it("APPROVED with the role granted: refreshes the session, then opens the dashboard", async () => {
    serve({
      mine: [mine([application({ status: "APPROVED", roleGranted: true, practiceId: "a1" })])],
    });
    vi.mocked(updateSession).mockResolvedValue({
      sessionStatus: SESSION_STATUS.SESSION_UPDATED,
      userData: { email: "dan@example.com", username: "dan" },
    });
    const user = setup();

    expect(
      await screen.findByRole("heading", { name: "Your application was approved" })
    ).toBeInTheDocument();
    expect(screen.getByText(/Smile Street is ready/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Open the dashboard" }));

    expect(updateSession).toHaveBeenCalledOnce();
    await waitFor(() => expect(goTo).toHaveBeenCalledWith("/dashboard"));
  });

  it("APPROVED with the role granted: sends to the login page when the session has ended", async () => {
    serve({
      mine: [mine([application({ status: "APPROVED", roleGranted: true })])],
    });
    vi.mocked(updateSession).mockResolvedValue({
      sessionStatus: SESSION_STATUS.SESSION_DELETED,
      userData: null,
    });
    const user = setup();

    await user.click(await screen.findByRole("button", { name: "Open the dashboard" }));

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("/login"));
  });

  it("APPROVED without the role yet: being finalised, and Check again reloads", async () => {
    const fetchMock = serve({
      mine: [
        mine([application({ status: "APPROVED", roleGranted: false })]),
        mine([application({ status: "APPROVED", roleGranted: true })]),
      ],
    });
    const user = setup();

    expect(await screen.findByText(/being finalised/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open the dashboard" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Check again" }));

    expect(await screen.findByRole("button", { name: "Open the dashboard" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("APPROVED without the role yet: Check again says so when it is still not ready (P17)", async () => {
    serve({ mine: [mine([application({ status: "APPROVED", roleGranted: false })])] });
    const user = setup();

    await user.click(await screen.findByRole("button", { name: "Check again" }));

    expect(
      await screen.findByText(
        "Not ready yet. This can take a minute. Check again shortly, or sign out and sign in again."
      )
    ).toBeInTheDocument();
  });

  it("REJECTED: names who gave the reason, and offers to apply again", async () => {
    serve({ mine: [mine([application({ status: "REJECTED", rejectionReason: "Licence not found" })])] });
    setup();

    expect(await screen.findByText("Reason given by the administrator:")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Apply again" })).toBeInTheDocument();
    expect(screen.getByText("You can correct the details below and apply again.")).toBeInTheDocument();
  });

  it("shows the latest application only (newest first)", async () => {
    serve({
      mine: [
        mine([
          application({ _id: "a2" }),
          application({ _id: "a1", status: "REJECTED", rejectionReason: "Old" }),
        ]),
      ],
    });
    setup();

    expect(
      await screen.findByRole("heading", { name: "Your application is under review" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Old")).not.toBeInTheDocument();
  });

  it("says when the application cannot be loaded", async () => {
    serve({ mine: [{ status: 502, body: { message: "The application service could not be reached." } }] });
    setup();

    expect(
      await screen.findByText("The application service could not be reached.")
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("application page", () => {
  it("has a title and the page heading", () => {
    serve({ mine: [mine([])] });
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <ApplicationPage />
        </ToastProvider>
      </QueryClientProvider>
    );
    expect(screen.getByRole("heading", { level: 1, name: "Your application" })).toBeInTheDocument();
    expect(screen.getByText("Dentists apply to run their practice on Dentini")).toBeInTheDocument();
  });
});

describe("Application page and the email address (A32)", () => {
  const claims = (emailConfirmed: boolean) => ({
    userId: "u1",
    email: "dan@example.com",
    username: "dan",
    role: { name: "USER", accessResources: [] },
    practiceId: null,
    emailConfirmed,
    accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
    sessionExpiresAt: null,
  });

  const setupWithClaims = (emailConfirmed: boolean) => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    render(
      <AuthContext.Provider
        value={{
          isAuthenticated: true,
          claims: claims(emailConfirmed),
          refreshSession: vi.fn(async () => true),
          logout: vi.fn(),
          login: vi.fn(),
          classicLoginLoading: false,
          userData: { email: "dan@example.com", username: "dan" },
          classicSignUp: vi.fn(),
          classicSignUpLoading: false,
        }}
      >
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <Application />
          </ToastProvider>
        </QueryClientProvider>
      </AuthContext.Provider>
    );
    return userEvent.setup();
  };

  it("says up front that the address must be confirmed, inside the form, leaving the button to the warning bar (f06-01a)", async () => {
    serve({ mine: [mine([])] });
    setupWithClaims(false);

    expect(await screen.findByText(/Before you can send your application/)).toBeInTheDocument();
    expect(
      screen.getByText(/Once you opened the link, even in another browser, try again here\./)
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send the link again" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send application" })).toBeInTheDocument();
  });

  it("says nothing of it once the address is confirmed", async () => {
    serve({ mine: [mine([])] });
    setupWithClaims(true);

    await screen.findByRole("heading", { name: "Apply as a dentist" });
    expect(screen.queryByText(/Before you can send your application/)).not.toBeInTheDocument();
  });

  it("shows the prompt instead of the raw 403 when the API refuses an unconfirmed account", async () => {
    serve({ mine: [mine([])], post: { status: 403, body: { message: EMAIL_NOT_CONFIRMED_MESSAGE } } });
    const user = setup();
    await screen.findByRole("heading", { name: "Apply as a dentist" });
    await fillForm(user);

    await user.click(screen.getByRole("button", { name: "Send application" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Before you can send your application, please confirm your email address."
    );
  });

  it("keeps a sign-up's application waiting for the address without an error, pre-filled", async () => {
    window.sessionStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({
        values: { ...sent, address: { ...sent.address } },
        message: EMAIL_NOT_CONFIRMED_MESSAGE,
      })
    );
    serve({ mine: [mine([])] });
    setupWithClaims(false);

    expect(await screen.findByLabelText(/Practice name/)).toHaveValue("Smile Street");
    expect(screen.queryByText(/could not be sent/)).not.toBeInTheDocument();
    expect(screen.getByText(/Before you can send your application/)).toBeInTheDocument();
  });
});
