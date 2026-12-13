import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Profile } from "helpers/profile";

import EmailSettings from "./EmailSettings";

// userEvent typing in a busy full run takes seconds; keep far from the 5 s default.
vi.setConfig({ testTimeout: 20_000 });

const CONFIRMED: Profile = { email: "ann@example.com", username: "ann", emailConfirmed: true };

type Call = { url: string; method: string; body: unknown };

/** fetch as this app's email routes answer; records every call. */
const serve = (answers: Record<string, { status?: number; body?: unknown }>) => {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      const answer = answers[`${method} ${url}`];
      if (!answer) throw new Error(`unexpected ${method} ${url}`);
      return new Response(JSON.stringify(answer.body ?? {}), { status: answer.status ?? 200 });
    })
  );
  return calls;
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("EmailSettings", () => {
  it("shows a confirmed address, and no resend button", () => {
    render(<EmailSettings profile={CONFIRMED} onChanged={vi.fn()} />);

    expect(screen.getByText("ann@example.com")).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send the link again" })).not.toBeInTheDocument();
  });

  it("offers a new link for an unconfirmed address and reads the answer out", async () => {
    const calls = serve({ "POST /api/email/resend": { status: 202, body: { message: "A new link is on its way." } } });
    const user = userEvent.setup();
    render(<EmailSettings profile={{ ...CONFIRMED, emailConfirmed: false }} onChanged={vi.fn()} />);

    expect(screen.getByText("Not confirmed")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send the link again" }));

    expect(await screen.findByText("A new link is on its way.")).toBeInTheDocument();
    expect(calls[0].body).toEqual({ purpose: "email-confirmation" });
  });

  it("asks for a new address with the current password and explains when it takes effect", async () => {
    const onChanged = vi.fn();
    const calls = serve({ "POST /api/profile/email": { body: { success: true } } });
    const user = userEvent.setup();
    render(<EmailSettings profile={CONFIRMED} onChanged={onChanged} />);

    expect(screen.getByText(/The change takes effect once you open it/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^New email address/), "new@example.com");
    await user.type(screen.getByLabelText(/^Current password/), "my password");
    await user.click(screen.getByRole("button", { name: "Change email address" }));

    expect(await screen.findByText(/We sent a confirmation link to new@example.com/)).toBeInTheDocument();
    expect(calls).toEqual([
      {
        url: "/api/profile/email",
        method: "POST",
        body: { email: "new@example.com", currentPassword: "my password" },
      },
    ]);
    expect(onChanged).toHaveBeenCalled();
    expect(screen.getByLabelText(/^Current password/)).toHaveValue("");
  });

  it("checks the fields before sending: a valid, different address and a password", async () => {
    const calls = serve({});
    const user = userEvent.setup();
    render(<EmailSettings profile={CONFIRMED} onChanged={vi.fn()} />);

    await user.type(screen.getByLabelText(/^New email address/), "ANN@example.com");
    await user.click(screen.getByRole("button", { name: "Change email address" }));

    expect(screen.getByText("This is already your email address")).toBeInTheDocument();
    expect(screen.getByText("Enter your current password")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Current password/)).toHaveAttribute("aria-invalid", "true");
    expect(calls).toHaveLength(0);
  });

  it("says a taken address in plain words under the field (P14)", async () => {
    serve({
      "POST /api/profile/email": {
        status: 400,
        body: { message: "Duplicate keys", fields: [{ path: "email", msg: "taken" }] },
      },
    });
    const user = userEvent.setup();
    render(<EmailSettings profile={CONFIRMED} onChanged={vi.fn()} />);

    await user.type(screen.getByLabelText(/^New email address/), "bob@example.com");
    await user.type(screen.getByLabelText(/^Current password/), "my password");
    await user.click(screen.getByRole("button", { name: "Change email address" }));

    expect(
      await screen.findByText("This email address already has an account. Use another address.")
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^New email address/)).toHaveAttribute("aria-invalid", "true");
  });

  it("shows a wrong password next to the password field", async () => {
    serve({ "POST /api/profile/email": { status: 403, body: { message: "The current password is not correct" } } });
    const user = userEvent.setup();
    render(<EmailSettings profile={CONFIRMED} onChanged={vi.fn()} />);

    await user.type(screen.getByLabelText(/^New email address/), "new@example.com");
    await user.type(screen.getByLabelText(/^Current password/), "wrong");
    await user.click(screen.getByRole("button", { name: "Change email address" }));

    expect(await screen.findByText("The current password is not correct")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Current password/)).toHaveAttribute("aria-describedby", "current-password-error");
  });

  it("shows a pending address with send again and cancel", async () => {
    const onChanged = vi.fn();
    const calls = serve({
      "POST /api/email/resend": { status: 202, body: { message: "A new link is on its way." } },
      "DELETE /api/profile/email": { body: { success: true } },
    });
    const user = userEvent.setup();
    render(<EmailSettings profile={{ ...CONFIRMED, pendingEmail: "new@example.com" }} onChanged={onChanged} />);

    expect(screen.getByText("Waiting for confirmation: new@example.com")).toBeInTheDocument();
    expect(screen.getByText(/you sign in with ann@example.com/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send again" }));
    await screen.findByText("A new link is on its way.");
    await user.click(screen.getByRole("button", { name: "Cancel the change" }));

    expect(await screen.findByText("The change of address was cancelled.")).toBeInTheDocument();
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      "POST /api/email/resend",
      "DELETE /api/profile/email",
    ]);
    expect(calls[0].body).toEqual({ purpose: "email-change" });
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
  });
});
