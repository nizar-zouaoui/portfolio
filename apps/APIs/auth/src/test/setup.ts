import { useTestJwtSecret } from "@nizar-repo/route-protection/testing";
import { vi } from "vitest";

useTestJwtSecret();

// Read when src/app.ts is imported (cors.test.ts); never from a .env file.
process.env.CORS_ORIGINS = "https://localhost:3000,https://clinic.example.test";
delete process.env.TRUSTED_PROXIES;

// Every request of a test file comes from the same address (127.0.0.1), so
// the address-wide limits are raised, as in the e2e stack. The per-email
// limit keeps its default. The rate limit tests set their own values.
process.env.RATE_LIMIT_LOGIN_PER_ADDRESS = "100000";
process.env.RATE_LIMIT_SIGN_UP_PER_ADDRESS = "100000";
process.env.RATE_LIMIT_REFRESH_PER_ADDRESS = "100000";
delete process.env.RATE_LIMIT_REFRESH_WINDOW_MINUTES;
delete process.env.SESSION_LIFETIME_DAYS;
delete process.env.RATE_LIMIT_LOGIN_PER_EMAIL;
delete process.env.RATE_LIMIT_LOGIN_WINDOW_MINUTES;
delete process.env.RATE_LIMIT_SIGN_UP_WINDOW_MINUTES;
process.env.RATE_LIMIT_EMAIL_CONFIRM_PER_ADDRESS = "100000";
process.env.RATE_LIMIT_EMAIL_LINKS_PER_ADDRESS = "100000";
delete process.env.RATE_LIMIT_EMAIL_CONFIRM_WINDOW_MINUTES;
delete process.env.RATE_LIMIT_EMAIL_LINKS_PER_ACCOUNT;
delete process.env.RATE_LIMIT_EMAIL_LINKS_WINDOW_MINUTES;
delete process.env.EMAIL_CONFIRMATION_LINK_HOURS;
process.env.RATE_LIMIT_PASSWORD_FORGOT_PER_ADDRESS = "100000";
process.env.RATE_LIMIT_PASSWORD_RESET_PER_ADDRESS = "100000";
delete process.env.RATE_LIMIT_PASSWORD_FORGOT_PER_EMAIL;
delete process.env.RATE_LIMIT_PASSWORD_FORGOT_WINDOW_MINUTES;
delete process.env.RATE_LIMIT_PASSWORD_RESET_WINDOW_MINUTES;
delete process.env.PASSWORD_RESET_LINK_MINUTES;

// No test ever reaches a notifications API (the developer's own may be
// running on port 4008): queueEmail is replaced by a recorder in every test
// file. test/helpers.ts reads what was queued (`queuedEmails`).
vi.mock("@nizar-repo/notifications-sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@nizar-repo/notifications-sdk")>();
  return {
    ...actual,
    queueEmail: vi.fn(async (_service: string, body: { template: string; idempotencyKey: string }) => ({
      id: "000000000000000000000000",
      template: body.template,
      status: "queued",
      idempotencyKey: body.idempotencyKey,
      createdAt: new Date().toISOString(),
    })),
  };
});
