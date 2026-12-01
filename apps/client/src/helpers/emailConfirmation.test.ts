import { afterEach, describe, expect, it, vi } from "vitest";

import {
  confirmEmail,
  EMAIL_CONFIRM_ROUTE,
  EMAIL_NOT_CONFIRMED_MESSAGE,
  isNotConfirmedFailure,
  takeTokenFromAddressBar,
  tokenFromFragment,
} from "./emailConfirmation";

/** A token of the right shape (never a real one). */
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE";

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("tokenFromFragment", () => {
  it("reads the token of #token=...", () => {
    expect(tokenFromFragment(`#token=${TOKEN}`)).toBe(TOKEN);
    expect(tokenFromFragment(`token=${TOKEN}`)).toBe(TOKEN);
  });

  it.each(["", "#", "#token=", "#token=short", `#other=${TOKEN}`, `#token=${TOKEN}x`, "#token=<script>"])(
    "answers null for %j",
    (hash) => {
      expect(tokenFromFragment(hash)).toBeNull();
    }
  );
});

describe("takeTokenFromAddressBar", () => {
  it("removes the fragment from the address bar, keeps path and query, and hands the token out once", () => {
    window.history.replaceState(null, "", `/confirm-email?next=%2Fdoctors#token=${TOKEN}`);

    expect(takeTokenFromAddressBar()).toBe(TOKEN);
    expect(window.location.hash).toBe("");
    expect(window.location.pathname + window.location.search).toBe("/confirm-email?next=%2Fdoctors");
    expect(window.location.href).not.toContain(TOKEN);
    expect(takeTokenFromAddressBar()).toBeNull();
  });

  it("removes a fragment that holds no usable token too", () => {
    window.history.replaceState(null, "", "/confirm-email#token=nope");

    expect(takeTokenFromAddressBar()).toBeNull();
    expect(window.location.hash).toBe("");
  });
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
