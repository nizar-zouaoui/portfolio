import { SERVICE_ROLE_NAME } from "@nizar-repo/route-protection";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import { httpStub } from "test/httpJsonStub";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { notificationsApiBaseUrl, QUEUE_EMAIL_TIMEOUT_MS, queueEmail, QueueEmailError } from "./index";

vi.mock("../helpers/httpJson", () => import("test/httpJsonStub"));

beforeEach(() => httpStub.reset());
afterEach(() => vi.unstubAllEnvs());

const EMAIL = {
  template: "welcome",
  to: { userId: "6650aa0000000000000000aa" },
  data: { name: "Amira" },
  idempotencyKey: "auth:welcome:6650aa0000000000000000aa",
};
const QUEUED = {
  id: "6650bb0000000000000000bb",
  template: "welcome",
  status: "queued",
  idempotencyKey: EMAIL.idempotencyKey,
  createdAt: "2026-12-01T08:00:00.000Z",
};

describe("notificationsApiBaseUrl", () => {
  it("is the API's own port outside production, never the gateway", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(notificationsApiBaseUrl()).toBe("http://localhost:4008/api/v1/notifications");
  });

  it("is the notifications service on the internal network in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(notificationsApiBaseUrl()).toBe("http://notifications:3000/api/v1/notifications");
  });
});

describe("queueEmail", () => {
  it("POSTs the email to /emails with a short timeout", async () => {
    vi.stubEnv("NODE_ENV", "development");
    httpStub.answer = { status: 201, body: QUEUED };

    expect(await queueEmail("auth", EMAIL)).toEqual(QUEUED);

    const [call] = httpStub.calls;
    expect(call.url).toBe("http://localhost:4008/api/v1/notifications/emails");
    expect(call.options).toMatchObject({ method: "POST", body: EMAIL, timeoutMs: QUEUE_EMAIL_TIMEOUT_MS });
    expect(QUEUE_EMAIL_TIMEOUT_MS).toBeLessThanOrEqual(5_000);
  });

  it.each(["auth", "medical-histories", "practices"] as const)(
    "sends a 60-second service token of the %s service with only WRITE_ALL on EMAILS",
    async (service) => {
      httpStub.answer = { status: 201, body: QUEUED };

      await queueEmail(service, EMAIL);

      const payload = validateTokenSecure(httpStub.calls[0].options.headers!.Authorization) as ReturnType<
        typeof validateTokenSecure
      > & { exp: number; iat: number };
      expect(payload).toMatchObject({
        userId: `service:${service}`,
        role: {
          name: SERVICE_ROLE_NAME,
          accessResources: [{ accessPrivilege: "WRITE_ALL", resource: "EMAILS" }],
        },
      });
      expect(payload).not.toHaveProperty("practiceId");
      expect(payload.exp - payload.iat).toBe(60);
    }
  );

  it("resolves with the existing email on a repeat (200)", async () => {
    httpStub.answer = { status: 200, body: QUEUED };

    expect(await queueEmail("auth", EMAIL)).toEqual(QUEUED);
  });

  it("rejects with the status and message when the API refuses", async () => {
    httpStub.answer = { status: 422, body: { message: "Unprocessable Entity" } };

    const error = await queueEmail("auth", EMAIL).catch((caught) => caught);

    expect(error).toBeInstanceOf(QueueEmailError);
    expect(error).toMatchObject({ status: 422, message: "The notifications API answered 422: Unprocessable Entity" });
  });

  it("rejects when the API cannot be reached or does not answer in time", async () => {
    const cause = new Error("No answer within 5000 ms");
    httpStub.failWith = cause;

    const error = await queueEmail("auth", EMAIL).catch((caught) => caught);

    expect(error).toBeInstanceOf(QueueEmailError);
    expect(error).toMatchObject({ status: undefined, cause });
  });
});
