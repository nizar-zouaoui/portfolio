import { useTestJwtSecret } from "@nizar-repo/route-protection/testing";
import { beforeEach, vi } from "vitest";

import { httpStub } from "./httpJsonStub";

// The only way out to another API (the auth API, when a practice links an
// account) is a recorder in every test file: nothing leaves the process.
// It answers that the account is confirmed unless a test says otherwise.
vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));
beforeEach(() => httpStub.reset());

// No test ever reaches a notifications API (the developer's own may be
// running on port 4008): queueEmail is a recorder in every test file (the
// account-linked email calls it). The booking emails job is never started by
// a test that does not start it, and its own tests give it a queue function
// of their own.
vi.mock("@nizar-repo/notifications-sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@nizar-repo/notifications-sdk")>();
  return {
    ...actual,
    // Answers as the API does for a new email; a test that needs another
    // answer (a refusal, no answer at all) sets one with mockImplementationOnce.
    queueEmail: vi.fn(async (_service: string, body: { template: string; idempotencyKey: string }) => ({
      id: "000000000000000000000000",
      template: body.template,
      status: "queued",
      idempotencyKey: body.idempotencyKey,
      createdAt: new Date().toISOString(),
    })),
  };
});
beforeEach(async () => {
  const { queueEmail } = await import("@nizar-repo/notifications-sdk");
  vi.mocked(queueEmail).mockClear();
});

useTestJwtSecret();

// Read when src/app.ts is imported (cors.test.ts); never from a .env file.
process.env.CORS_ORIGINS = "https://localhost:3000,https://clinic.example.test";
delete process.env.TRUSTED_PROXIES;
// The booking emails' defaults (src/config.ts), never a developer's settings.
for (const variable of [
  "REMINDER_HOURS_BEFORE",
  "BOOKING_EMAILS_POLL_INTERVAL_MS",
  "BOOKING_EMAILS_RETRY_BASE_DELAY_MS",
  "BOOKING_EMAILS_RETRY_MAX_DELAY_MS",
  "BOOKING_EMAILS_LEASE_MS",
])
  delete process.env[variable];
