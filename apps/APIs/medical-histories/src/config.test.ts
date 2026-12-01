import { describe, expect, it } from "vitest";

import { loadBookingEmailsConfig, reminderWindowMs } from "./config";

describe("loadBookingEmailsConfig", () => {
  it("has a default for every setting: a reminder 24 hours before, a pass every minute", () => {
    expect(loadBookingEmailsConfig({})).toEqual({
      reminderHoursBefore: 24,
      pollIntervalMs: 60_000,
      retryBaseDelayMs: 60_000,
      retryMaxDelayMs: 3_600_000,
      leaseMs: 120_000,
    });
    expect(reminderWindowMs(loadBookingEmailsConfig({}))).toBe(24 * 3_600_000);
  });

  it("reads every setting, blank ones as unset", () => {
    expect(
      loadBookingEmailsConfig({
        REMINDER_HOURS_BEFORE: "48",
        BOOKING_EMAILS_POLL_INTERVAL_MS: "2000",
        BOOKING_EMAILS_RETRY_BASE_DELAY_MS: " 1000 ",
        BOOKING_EMAILS_RETRY_MAX_DELAY_MS: "",
        BOOKING_EMAILS_LEASE_MS: "30000",
      })
    ).toEqual({
      reminderHoursBefore: 48,
      pollIntervalMs: 2000,
      retryBaseDelayMs: 1000,
      retryMaxDelayMs: 3_600_000,
      leaseMs: 30_000,
    });
  });

  it.each([
    ["REMINDER_HOURS_BEFORE", "0"],
    ["REMINDER_HOURS_BEFORE", "169"],
    ["REMINDER_HOURS_BEFORE", "24.5"],
    ["REMINDER_HOURS_BEFORE", "-1"],
    ["BOOKING_EMAILS_POLL_INTERVAL_MS", "soon"],
    ["BOOKING_EMAILS_LEASE_MS", "1000"],
  ])("refuses %s=%s, naming the variable and never the value", (variable, value) => {
    expect(() => loadBookingEmailsConfig({ [variable]: value })).toThrow(variable);
    try {
      loadBookingEmailsConfig({ [variable]: value });
    } catch (error) {
      expect((error as Error).message).not.toContain(`=${value}`);
    }
  });

  it("refuses a longest delay below the first one", () => {
    expect(() =>
      loadBookingEmailsConfig({
        BOOKING_EMAILS_RETRY_BASE_DELAY_MS: "5000",
        BOOKING_EMAILS_RETRY_MAX_DELAY_MS: "1000",
      })
    ).toThrow("BOOKING_EMAILS_RETRY_MAX_DELAY_MS");
  });
});
