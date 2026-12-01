import { afterEach, describe, expect, it, vi } from "vitest";

import {
  confirmEmail,
  EMAIL_CONFIRM_ROUTE,
  EMAIL_NOT_CONFIRMED_MESSAGE,
  isNotConfirmedFailure,
} from "./emailConfirmation";

/** A token of the right shape (never a real one). */
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("confirmEmail", () => {
  it("posts the token in the body, never in the address, without a Referer", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ purpose: "email-change" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await confirmEmail(TOKEN);

    expect(result).toEqual({ ok: true, value: { purpose: "email-change" } });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(EMAIL_CONFIRM_ROUTE);
    expect(url).not.toContain(TOKEN);
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ token: TOKEN });
    expect(init.referrerPolicy).toBe("no-referrer");
  });

  it("answers the server's fixed message on a refusal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ message: "This link does not work any more." }), { status: 400 }))
    );

    expect(await confirmEmail(TOKEN)).toMatchObject({ ok: false, status: 400, message: "This link does not work any more." });
  });
});

describe("isNotConfirmedFailure", () => {
  it("knows the refusal of an unconfirmed account, and only that one", () => {
    expect(isNotConfirmedFailure({ status: 403, message: EMAIL_NOT_CONFIRMED_MESSAGE })).toBe(true);
    expect(isNotConfirmedFailure({ status: 403, message: "Request refused" })).toBe(false);
    expect(isNotConfirmedFailure({ status: 409, message: EMAIL_NOT_CONFIRMED_MESSAGE })).toBe(false);
  });
});
