import { afterEach, describe, expect, it } from "vitest";

import { takeTokenFromAddressBar, tokenFromFragment } from "./linkToken";

/** A token of the right shape (never a real one). */
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE";

afterEach(() => {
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
  it("works the same on the password reset page", () => {
    window.history.replaceState(null, "", `/reset-password#token=${TOKEN}`);

    expect(takeTokenFromAddressBar()).toBe(TOKEN);
    expect(window.location.href).not.toContain(TOKEN);
    expect(window.location.pathname).toBe("/reset-password");
  });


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
