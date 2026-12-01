import type { SessionClaims } from "@nizar-repo/auth-types/security/claims";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ConfirmEmailPage, { metadata } from "app/(app)/confirm-email/page";
import { AuthContext } from "Contexts/AuthContext";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EMAIL_NOT_CONFIRMED_MESSAGE } from "helpers/emailConfirmation";

import ConfirmEmailNotice from "./ConfirmEmailNotice";
import ConfirmEmailPrompt from "./ConfirmEmailPrompt";

vi.setConfig({ testTimeout: 20_000 });

const navigation = vi.hoisted(() => ({ pathname: "/doctors" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => navigation.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

/** A token of the right shape (never a real one). */
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE";

type AuthValue = NonNullable<React.ContextType<typeof AuthContext>>;

const claimsWith = (emailConfirmed: boolean): SessionClaims => ({
  userId: "0000000000000000000000a1",
  email: "ann@example.com",
  username: "ann",
  role: { name: "USER", accessResources: [] },
  practiceId: null,
  emailConfirmed,
  accessTokenExpiresAt: "2030-01-01T00:15:00.000Z",
  sessionExpiresAt: null,
});

const authValue = (over: Partial<AuthValue> = {}): AuthValue => ({
  isAuthenticated: true,
  claims: claimsWith(false),
  refreshSession: vi.fn(async () => true),
  logout: vi.fn(),
  login: vi.fn(),
  classicLoginLoading: false,
  userData: { email: "ann@example.com", username: "ann" },
  classicSignUp: vi.fn(),
  classicSignUpLoading: false,
  ...over,
});

const signedOut = () =>
  authValue({ isAuthenticated: false, claims: null, userData: null });

const renderWith = (value: AuthValue, ui: React.ReactNode) =>
  render(<AuthContext.Provider value={value}>{ui}</AuthContext.Provider>);

type Call = { url: string; method: string; body: unknown; referrerPolicy?: string };

const serve = (answers: Record<string, { status?: number; body?: unknown }>) => {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({
        url,
        method,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
        referrerPolicy: init?.referrerPolicy,
      });
      const answer = answers[`${method} ${url}`];
      if (!answer) throw new Error(`unexpected ${method} ${url}`);
      return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status ?? 200 });
    })
  );
  return calls;
};

beforeEach(() => {
  navigation.pathname = "/doctors";
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("/confirm-email", () => {
  it("has a title and sends no referrer", () => {
    expect(metadata.title).toBe("Confirm your email address - Dentini");
    expect(metadata.referrer).toBe("no-referrer");
  });

  it("loading the page with a token sends nothing: it takes the token off the address bar and asks first", async () => {
    window.history.replaceState(null, "", `/confirm-email#token=${TOKEN}`);
    const calls = serve({ "POST /api/email/confirm": { body: { purpose: "email-confirmation" } } });

    renderWith(authValue(), <ConfirmEmailPage />);

    expect(await screen.findByRole("button", { name: "Confirm this email address" })).toBeInTheDocument();
    expect(screen.getByText(/Confirm only if you created the Dentini account yourself/)).toBeInTheDocument();
    expect(window.location.href).not.toContain(TOKEN);
    // Give any stray effect a chance to run: still nothing sent.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(calls).toEqual([]);
  });

  it("posts the token in the body only when the button is pressed, once, and says the address is confirmed", async () => {
    window.history.replaceState(null, "", `/confirm-email#token=${TOKEN}`);
    const calls = serve({ "POST /api/email/confirm": { body: { purpose: "email-confirmation" } } });
    const value = authValue();

    renderWith(value, <ConfirmEmailPage />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Confirm this email address" }));

    expect(await screen.findByText("Your email address is confirmed")).toBeInTheDocument();
    expect(window.location.href).not.toContain(TOKEN);
    expect(calls).toEqual([
      { url: "/api/email/confirm", method: "POST", body: { token: TOKEN }, referrerPolicy: "no-referrer" },
    ]);
    // Signed in here: the session is renewed, so the confirmed state shows without signing in again.
    await waitFor(() => expect(value.refreshSession).toHaveBeenCalledOnce());
  });

  it("says a new address is confirmed and to sign in with it", async () => {
    window.history.replaceState(null, "", `/confirm-email#token=${TOKEN}`);
    serve({ "POST /api/email/confirm": { body: { purpose: "email-change" } } });

    renderWith(authValue({ claims: claimsWith(true) }), <ConfirmEmailPage />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Confirm this email address" }));

    expect(await screen.findByText("Your new email address is confirmed")).toBeInTheDocument();
    expect(screen.getByText("From now on, sign in with your new address.")).toBeInTheDocument();
  });

  it("works signed out (another browser): confirms, then offers to sign in", async () => {
    window.history.replaceState(null, "", `/confirm-email#token=${TOKEN}`);
    serve({ "POST /api/email/confirm": { body: { purpose: "email-confirmation" } } });
    const value = signedOut();

    renderWith(value, <ConfirmEmailPage />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Confirm this email address" }));

    expect(await screen.findByText("Your email address is confirmed")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
    expect(value.refreshSession).not.toHaveBeenCalled();
  });

  it("shows the fixed failure and a way to get a new link", async () => {
    window.history.replaceState(null, "", `/confirm-email#token=${TOKEN}`);
    serve({
      "POST /api/email/confirm": { status: 400, body: { message: "This link does not work any more." } },
      "POST /api/email/resend": { status: 202, body: { message: "A new link is on its way." } },
    });
    const user = userEvent.setup();

    renderWith(authValue(), <ConfirmEmailPage />);
    await user.click(await screen.findByRole("button", { name: "Confirm this email address" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("This link does not work any more.");
    await user.click(screen.getByRole("button", { name: "Send me a new link" }));
    expect(await screen.findByText("A new link is on its way.")).toBeInTheDocument();
  });

  it("asks a signed-out visitor with a dead link to sign in for a new one", async () => {
    window.history.replaceState(null, "", `/confirm-email#token=${TOKEN}`);
    serve({ "POST /api/email/confirm": { status: 400, body: { message: "This link does not work any more." } } });

    renderWith(signedOut(), <ConfirmEmailPage />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Confirm this email address" }));

    expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/login?next=%2Fconfirm-email"
    );
  });

  it("without a token, right after sign-up: check your inbox, with a new link and a way on", async () => {
    window.history.replaceState(null, "", "/confirm-email?next=%2Fbook%3Fdoctor%3Damira");
    const calls = serve({});

    renderWith(authValue(), <ConfirmEmailPage />);

    expect(await screen.findByText("Check your inbox")).toBeInTheDocument();
    expect(screen.getByText("ann@example.com")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send the link again" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute("href", "/book?doctor=amira");
    expect(calls).toHaveLength(0);
  });
});

describe("ConfirmEmailNotice", () => {
  it("tells a signed-in, unconfirmed account what is waiting and cannot be dismissed", () => {
    renderWith(authValue(), <ConfirmEmailNotice />);

    const notice = screen.getByRole("region", { name: "Confirm your email address" });
    expect(notice).toHaveTextContent("We sent a link to ann@example.com");
    expect(notice).toHaveTextContent("you cannot book online");
    expect(screen.queryByRole("button", { name: /close|dismiss/i })).not.toBeInTheDocument();
  });

  it("sends the link again and reads the answer out", async () => {
    const calls = serve({ "POST /api/email/resend": { status: 202, body: { message: "A new link is on its way." } } });
    const user = userEvent.setup();
    renderWith(authValue(), <ConfirmEmailNotice />);

    await user.click(screen.getByRole("button", { name: "Send the link again" }));

    expect(await screen.findByRole("status")).toHaveTextContent("A new link is on its way.");
    expect(calls[0]).toMatchObject({ url: "/api/email/resend", body: { purpose: "email-confirmation" } });
  });

  it("shows the limit's message when too many links were asked for", async () => {
    serve({ "POST /api/email/resend": { status: 429, body: { message: "Too many attempts. Try again in 60 minutes." } } });
    const user = userEvent.setup();
    renderWith(authValue(), <ConfirmEmailNotice />);

    await user.click(screen.getByRole("button", { name: "Send the link again" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Too many attempts");
  });

  it.each([
    ["a confirmed account", () => authValue({ claims: claimsWith(true) })],
    ["a signed-out visitor", signedOut],
  ])("shows nothing to %s", (_case, value) => {
    renderWith(value(), <ConfirmEmailNotice />);

    expect(screen.queryByRole("region", { name: "Confirm your email address" })).not.toBeInTheDocument();
  });

  it("is not repeated on the confirmation page itself", () => {
    navigation.pathname = "/confirm-email";
    renderWith(authValue(), <ConfirmEmailNotice />);

    expect(screen.queryByRole("region", { name: "Confirm your email address" })).not.toBeInTheDocument();
  });

  it("renews the session once when the tab comes back into view (confirmed in another tab)", () => {
    const value = authValue();
    renderWith(value, <ConfirmEmailNotice />);

    act(() => {
      window.dispatchEvent(new Event("focus"));
      window.dispatchEvent(new Event("focus"));
    });

    expect(value.refreshSession).toHaveBeenCalledOnce();
  });
});

describe("ConfirmEmailPrompt", () => {
  it("says what to do instead of the refusal, with the button", () => {
    render(<ConfirmEmailPrompt action="book" />);

    const prompt = screen.getByRole("alert");
    expect(prompt).toHaveTextContent("Before you can book online, please confirm your email address.");
    expect(prompt).toHaveTextContent(EMAIL_NOT_CONFIRMED_MESSAGE);
    expect(screen.getByRole("button", { name: "Send the link again" })).toBeInTheDocument();
  });

  it("is not an alert when the page shows it from the start", () => {
    render(<ConfirmEmailPrompt action="apply" live="none" />);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText(/Before you can send your application/)).toBeInTheDocument();
  });
});
