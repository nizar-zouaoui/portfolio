import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "testing/render";
import { DOCTOR_PAYLOAD, makeClaims } from "testing/token";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import ConfirmEmailNotice from ".";

const renew = vi.hoisted(() => vi.fn(async () => true));
vi.mock("sdks/sessionRenewal", () => ({ renewSessionOnce: renew }));

const fetchMock = vi.fn();
const answer = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    headers: new Headers(headers),
  }) as Response;

const CSRF = "c".repeat(43);

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  document.cookie = `__Host-CSRF_TOKEN=${CSRF}; path=/; Secure`;
});
afterEach(() => {
  fetchMock.mockReset();
  renew.mockReset();
  renew.mockImplementation(async () => true);
  vi.unstubAllGlobals();
  document.cookie = "__Host-CSRF_TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure";
});

const unconfirmed = makeClaims({ ...DOCTOR_PAYLOAD, emailConfirmed: false });
const show = (claims = unconfirmed) =>
  renderWithProviders(<ConfirmEmailNotice />, {
    auth: { claims, userData: { email: "doctor@example.com", username: "doctor" } },
  });

describe("ConfirmEmailNotice", () => {
  it("tells a signed-in account with an unconfirmed address that it gets no booking emails", () => {
    show();
    const notice = screen.getByRole("region", { name: "Confirm your email address" });
    expect(notice).toHaveTextContent("We sent a link to doctor@example.com");
    expect(notice).toHaveTextContent("you get no email about your online bookings");
  });

  it("lets a long address break anywhere, so it never widens a phone's page", () => {
    show();
    expect(screen.getByText("doctor@example.com")).toHaveClass("wrap-anywhere");
  });

  it("is not shown to a confirmed account, nor to a signed-out visitor", () => {
    const { unmount } = show(makeClaims({ ...DOCTOR_PAYLOAD, emailConfirmed: true }));
    expect(screen.queryByRole("region", { name: "Confirm your email address" })).not.toBeInTheDocument();
    unmount();
    renderWithProviders(<ConfirmEmailNotice />, { auth: { claims: null, isAuthenticated: false } });
    expect(screen.queryByRole("region", { name: "Confirm your email address" })).not.toBeInTheDocument();
  });

  it("asks the Next client's route for a new link, with the CSRF token and no token of its own", async () => {
    fetchMock.mockResolvedValue(answer(202, { message: "If your address still needs it, a new link is on its way." }));
    show();

    await userEvent.click(screen.getByRole("button", { name: "Send the link again" }));

    expect(await screen.findByRole("status")).toHaveTextContent("a new link is on its way");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/email/resend");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("same-origin");
    expect(init.headers).toEqual({ "Content-Type": "application/json", "X-CSRF-Token": CSRF });
    expect(JSON.parse(init.body as string)).toEqual({ purpose: "email-confirmation" });
    expect(JSON.stringify(init)).not.toMatch(/Bearer|Authorization/);
  });

  it("renews the session once and sends again after a 401", async () => {
    fetchMock
      .mockResolvedValueOnce(answer(401, { message: "Sign in to ask for a new link" }))
      .mockResolvedValueOnce(answer(202, { message: "On its way." }));
    show();

    await userEvent.click(screen.getByRole("button", { name: "Send the link again" }));

    expect(await screen.findByText("On its way.")).toBeInTheDocument();
    expect(renew).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("says when to try again after too many requests", async () => {
    fetchMock.mockResolvedValue(answer(429, { message: "Too many requests" }, { "Retry-After": "600" }));
    show();

    await userEvent.click(screen.getByRole("button", { name: "Send the link again" }));

    expect(await screen.findByText("Too many requests for now. Please try again in 10 minutes.")).toBeInTheDocument();
  });

  it("says so when the request cannot be sent", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    show();

    await userEvent.click(screen.getByRole("button", { name: "Send the link again" }));

    expect(await screen.findByText(/check your connection/)).toBeInTheDocument();
  });

  it("renews the session when the account says it has confirmed", async () => {
    show();

    await userEvent.click(screen.getByRole("button", { name: "I have confirmed it" }));

    expect(renew).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await screen.findByText(/Not confirmed yet/)).toBeInTheDocument();
  });
});
