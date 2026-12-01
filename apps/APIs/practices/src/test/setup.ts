import { useTestJwtSecret } from "@nizar-repo/route-protection/testing";
import { beforeEach, vi } from "vitest";

// No test ever reaches a notifications API (the developer's own may be
// running on port 4008): queueEmail is a recorder in every test file. It
// answers as the API does for a new email; a test that needs another answer
// (a failure, no answer at all) sets one with mockImplementationOnce.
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
beforeEach(async () => {
  const { queueEmail } = await import("@nizar-repo/notifications-sdk");
  vi.mocked(queueEmail).mockClear();
});

useTestJwtSecret();

// Read when src/app.ts is imported (cors.test.ts); never from a .env file.
process.env.CORS_ORIGINS = "https://localhost:3000,https://clinic.example.test";
delete process.env.TRUSTED_PROXIES;
