import { describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";

import {
  counterKey,
  emailConfirmLimit,
  emailLinkLimits,
  loginLimits,
  passwordForgotLimits,
  passwordResetLimit,
  RATE_LIMIT_DEFAULTS,
  readSetting,
  refreshLimit,
  retryAfterSeconds,
  signUpLimit,
  tooManyAttemptsMessage,
} from ".";

describe("rate limit settings", () => {
  it("defaults to 5 per email and address and 30 per address in 15 minutes, 10 sign-ups per hour, 60 failed refreshes in 15 minutes", () => {
    expect(RATE_LIMIT_DEFAULTS).toEqual({
      RATE_LIMIT_LOGIN_PER_EMAIL: 5,
      RATE_LIMIT_LOGIN_PER_ADDRESS: 30,
      RATE_LIMIT_LOGIN_WINDOW_MINUTES: 15,
      RATE_LIMIT_SIGN_UP_PER_ADDRESS: 10,
      RATE_LIMIT_SIGN_UP_WINDOW_MINUTES: 60,
      RATE_LIMIT_REFRESH_PER_ADDRESS: 60,
      RATE_LIMIT_REFRESH_WINDOW_MINUTES: 15,
      RATE_LIMIT_EMAIL_CONFIRM_PER_ADDRESS: 20,
      RATE_LIMIT_EMAIL_CONFIRM_WINDOW_MINUTES: 15,
      RATE_LIMIT_EMAIL_LINKS_PER_ACCOUNT: 3,
      RATE_LIMIT_EMAIL_LINKS_PER_ADDRESS: 20,
      RATE_LIMIT_EMAIL_LINKS_WINDOW_MINUTES: 60,
      RATE_LIMIT_PASSWORD_FORGOT_PER_EMAIL: 3,
      RATE_LIMIT_PASSWORD_FORGOT_PER_ADDRESS: 20,
      RATE_LIMIT_PASSWORD_FORGOT_WINDOW_MINUTES: 60,
      RATE_LIMIT_PASSWORD_RESET_PER_ADDRESS: 20,
      RATE_LIMIT_PASSWORD_RESET_WINDOW_MINUTES: 15,
    });
    expect(passwordForgotLimits({})).toEqual({
      perEmail: { name: "password-forgot:email", max: 3, windowMs: 60 * 60_000 },
      perAddress: { name: "password-forgot:address", max: 20, windowMs: 60 * 60_000 },
    });
    expect(passwordResetLimit({})).toEqual({
      name: "password-reset:address",
      max: 20,
      windowMs: 15 * 60_000,
    });
    expect(emailConfirmLimit({})).toEqual({
      name: "email-confirm:address",
      max: 20,
      windowMs: 15 * 60_000,
    });
    expect(emailLinkLimits({})).toEqual({
      perAccount: { name: "email-links:account", max: 3, windowMs: 60 * 60_000 },
      perAddress: { name: "email-links:address", max: 20, windowMs: 60 * 60_000 },
    });
    expect(refreshLimit({})).toEqual({
      name: "refresh:address",
      max: 60,
      windowMs: 15 * 60_000,
    });
    expect(loginLimits({})).toEqual({
      perEmail: { name: "login:email+address", max: 5, windowMs: 15 * 60_000 },
      perAddress: { name: "login:address", max: 30, windowMs: 15 * 60_000 },
    });
    expect(signUpLimit({})).toEqual({
      name: "sign-up:address",
      max: 10,
      windowMs: 60 * 60_000,
    });
  });

  it("reads every number from the environment", () => {
    const env = {
      RATE_LIMIT_LOGIN_PER_EMAIL: "3",
      RATE_LIMIT_LOGIN_PER_ADDRESS: " 50 ",
      RATE_LIMIT_LOGIN_WINDOW_MINUTES: "1",
      RATE_LIMIT_SIGN_UP_PER_ADDRESS: "2",
      RATE_LIMIT_SIGN_UP_WINDOW_MINUTES: "5",
    };
    expect(loginLimits(env).perEmail).toMatchObject({ max: 3, windowMs: 60_000 });
    expect(loginLimits(env).perAddress).toMatchObject({ max: 50, windowMs: 60_000 });
    expect(signUpLimit(env)).toMatchObject({ max: 2, windowMs: 5 * 60_000 });
  });

  it("uses the default, with one warning, for a value that is not a whole number above 0", () => {
    const warn = vi.spyOn(logger, "warn").mockImplementation(() => logger);
    for (const value of ["0", "-1", "2.5", "five", "1e400"])
      expect(readSetting({ RATE_LIMIT_LOGIN_PER_EMAIL: value }, "RATE_LIMIT_LOGIN_PER_EMAIL")).toBe(5);
    readSetting({ RATE_LIMIT_LOGIN_PER_EMAIL: "five" }, "RATE_LIMIT_LOGIN_PER_EMAIL");
    expect(warn).toHaveBeenCalledTimes(5);
    expect(warn.mock.calls[0][0]).toMatch(/RATE_LIMIT_LOGIN_PER_EMAIL/);
    expect(readSetting({ RATE_LIMIT_LOGIN_PER_EMAIL: "" }, "RATE_LIMIT_LOGIN_PER_EMAIL")).toBe(5);
    warn.mockRestore();
  });
});

describe("counterKey", () => {
  it("is a SHA-256 hex digest that does not contain the email or the address", () => {
    const key = counterKey({ name: "login:email+address" }, "ann@example.test", "198.18.0.1");
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain("ann");
    expect(key).not.toContain("198.18");
  });

  it("differs per limit and per subject, and is stable", () => {
    const a = counterKey({ name: "login:address" }, "198.18.0.1");
    expect(counterKey({ name: "login:address" }, "198.18.0.1")).toBe(a);
    expect(counterKey({ name: "sign-up:address" }, "198.18.0.1")).not.toBe(a);
    expect(counterKey({ name: "login:address" }, "198.18.0.2")).not.toBe(a);
    // The separator keeps ("ab", "c") and ("a", "bc") apart.
    expect(counterKey({ name: "x" }, "ab", "c")).not.toBe(counterKey({ name: "x" }, "a", "bc"));
  });
});

describe("the 429 answer", () => {
  it("rounds the wait up to whole seconds, at least 1", () => {
    const now = new Date("2026-01-01T00:00:00.000Z");
    expect(retryAfterSeconds(new Date("2026-01-01T00:15:00.000Z"), now)).toBe(900);
    expect(retryAfterSeconds(new Date("2026-01-01T00:00:00.200Z"), now)).toBe(1);
    expect(retryAfterSeconds(new Date("2025-12-31T23:59:00.000Z"), now)).toBe(1);
  });

  it("says how many minutes to wait", () => {
    expect(tooManyAttemptsMessage(900)).toBe("Too many attempts. Try again in 15 minutes.");
    expect(tooManyAttemptsMessage(61)).toBe("Too many attempts. Try again in 2 minutes.");
    expect(tooManyAttemptsMessage(60)).toBe("Too many attempts. Try again in 1 minute.");
    expect(tooManyAttemptsMessage(1)).toBe("Too many attempts. Try again in 1 minute.");
  });
});
