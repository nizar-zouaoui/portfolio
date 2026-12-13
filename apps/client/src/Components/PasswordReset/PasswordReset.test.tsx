import {
  FORGOT_PASSWORD_MESSAGE,
  INVALID_RESET_LINK_MESSAGE,
} from "@nizar-repo/auth-types/security/passwordReset";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ForgotPasswordPage, { metadata as forgotMetadata } from "app/(app)/forgot-password/page";
import ResetPasswordPage, { metadata as resetMetadata } from "app/(app)/reset-password/page";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 20_000 });

/** A token of the right shape (never a real one). */
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE";
const PASSWORD = "New-pass1!";

type Call = { url: string; method: string; body: unknown; referrerPolicy?: string };

const serve = (answers: Record<string, { status?: number; body?: unknown; headers?: Record<string, string> }>) => {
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
      return new Response(JSON.stringify(answer.body ?? {}), {
        status: answer.status ?? 200,
        headers: answer.headers,
      });
    })
  );
  return calls;
};

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

const fillPasswords = async (user: ReturnType<typeof userEvent.setup>, password: string, repeat = password) => {
  await user.type(await screen.findByLabelText(/^New password/), password);
  await user.type(screen.getByLabelText(/^Repeat new password/), repeat);
};

describe("/forgot-password", () => {
  it("has a title and is not indexed", () => {
    expect(forgotMetadata.title).toBe("Forgot your password? - Dentini");
    expect(forgotMetadata.robots).toEqual({ index: false, follow: false });
  });

  it("posts the email, then shows the one message whatever the answer was", async () => {
    const calls = serve({ "POST /api/password/forgot": { status: 202, body: { message: FORGOT_PASSWORD_MESSAGE } } });
    const user = userEvent.setup();

    render(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText(/Email address/), "  ann@example.com ");
    await user.click(screen.getByRole("button", { name: "Send me a reset link" }));

    expect(await screen.findByText(FORGOT_PASSWORD_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Check your inbox" })).toBeInTheDocument();
    expect(calls).toEqual([
      {
        url: "/api/password/forgot",
        method: "POST",
        body: { email: "ann@example.com" },
        referrerPolicy: "no-referrer",
      },
    ]);
  });

  it("refuses an email that cannot be one, sending nothing", async () => {
    const calls = serve({});
    const user = userEvent.setup();

    render(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText(/Email address/), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Send me a reset link" }));

    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute("aria-invalid", "true");
    expect(calls).toEqual([]);
  });

  it("answers too many requests in plain words, with the wait", async () => {
    serve({
      "POST /api/password/forgot": {
        status: 429,
        body: { message: "Too many attempts. Try again in 60 minutes." },
        headers: { "Retry-After": "1500" },
      },
    });
    const user = userEvent.setup();

    render(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText(/Email address/), "ann@example.com");
    await user.click(screen.getByRole("button", { name: "Send me a reset link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many requests from your network for now. Please try again in 25 minutes."
    );
  });

  it("is one card named by the page heading, with what to enter (f02-02)", () => {
    serve({});
    render(<ForgotPasswordPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Forgot your password?" })).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Forgot your password?" })).toBeInTheDocument();
    expect(
      screen.getByText(
        "Enter the email address of your account. If an account uses it, we send a link to choose a new password."
      )
    ).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Enter your email address")).toBeInTheDocument();
  });

  it("links back to the sign-in page", () => {
    serve({});
    render(<ForgotPasswordPage />);
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
  });
});

describe("/reset-password", () => {
  it("has a title and sends no referrer", () => {
    expect(resetMetadata.title).toBe("Your password - Dentini");
    expect(resetMetadata.referrer).toBe("no-referrer");
  });

  it("takes the token off the address bar and sends nothing before the form is submitted", async () => {
    window.history.replaceState(null, "", `/reset-password#token=${TOKEN}`);
    const calls = serve({});

    render(<ResetPasswordPage />);

    expect(await screen.findByRole("button", { name: "Set new password" })).toBeInTheDocument();
    expect(window.location.href).not.toContain(TOKEN);
    expect(window.location.pathname).toBe("/reset-password");
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(calls).toEqual([]);
  });

  it("posts the token and the new password in the body on submit, then says to sign in", async () => {
    window.history.replaceState(null, "", `/reset-password#token=${TOKEN}`);
    const calls = serve({ "POST /api/password/reset": { body: { message: "changed" } } });
    const user = userEvent.setup();

    render(<ResetPasswordPage />);
    await fillPasswords(user, PASSWORD);
    await user.click(screen.getByRole("button", { name: "Set new password" }));

    expect(await screen.findByRole("heading", { name: "Your password has been changed" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(calls).toEqual([
      {
        url: "/api/password/reset",
        method: "POST",
        body: { token: TOKEN, password: PASSWORD },
        referrerPolicy: "no-referrer",
      },
    ]);
  });

  it("checks the sign-up rules in the browser and sends nothing for a weak or unmatched password", async () => {
    window.history.replaceState(null, "", `/reset-password#token=${TOKEN}`);
    const calls = serve({});
    const user = userEvent.setup();

    render(<ResetPasswordPage />);
    await fillPasswords(user, "weakpass1!");
    await user.click(screen.getByRole("button", { name: "Set new password" }));
    expect(await screen.findByText("Password must contain at least one uppercase letter")).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^New password/));
    await user.clear(screen.getByLabelText(/^Repeat new password/));
    await fillPasswords(user, PASSWORD, `${PASSWORD}x`);
    await user.click(screen.getByRole("button", { name: "Set new password" }));
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(calls).toEqual([]);
  });

  it("keeps the form and the token after the API refused the password (the link is not used)", async () => {
    window.history.replaceState(null, "", `/reset-password#token=${TOKEN}`);
    let answer = {
      status: 422,
      body: { message: "Invalid password", fields: [{ path: "password", msg: "This page is out of date. Reload it and try again." }] },
    };
    const calls: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        calls.push(JSON.parse(String(init?.body)));
        return new Response(JSON.stringify(answer.body), { status: answer.status });
      })
    );
    const user = userEvent.setup();

    render(<ResetPasswordPage />);
    await fillPasswords(user, PASSWORD);
    await user.click(screen.getByRole("button", { name: "Set new password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("This page is out of date. Reload it and try again.");

    answer = { status: 200, body: { message: "changed" } } as typeof answer;
    await user.click(screen.getByRole("button", { name: "Set new password" }));
    expect(await screen.findByRole("heading", { name: "Your password has been changed" })).toBeInTheDocument();
    expect(calls).toEqual([
      { token: TOKEN, password: PASSWORD },
      { token: TOKEN, password: PASSWORD },
    ]);
  });

  it("shows the fixed failure of a link and offers a new one", async () => {
    window.history.replaceState(null, "", `/reset-password#token=${TOKEN}`);
    serve({ "POST /api/password/reset": { status: 400, body: { message: INVALID_RESET_LINK_MESSAGE } } });
    const user = userEvent.setup();

    render(<ResetPasswordPage />);
    await fillPasswords(user, PASSWORD);
    await user.click(screen.getByRole("button", { name: "Set new password" }));

    expect(await screen.findByText(INVALID_RESET_LINK_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ask for a new link" })).toHaveAttribute("href", "/forgot-password");
    expect(screen.queryByRole("button", { name: "Set new password" })).not.toBeInTheDocument();
  });

  it("without a token, explains and links to the forgot-password page", async () => {
    window.history.replaceState(null, "", "/reset-password");
    const calls = serve({});

    render(<ResetPasswordPage />);

    expect(await screen.findByRole("heading", { name: "Open the link from your email" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ask for a reset link" })).toHaveAttribute("href", "/forgot-password");
    expect(calls).toEqual([]);
  });
});
