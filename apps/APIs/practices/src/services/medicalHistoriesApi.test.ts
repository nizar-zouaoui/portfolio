import { SERVICE_ROLE_NAME } from "@nizar-repo/route-protection";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import { httpStub } from "test/httpJsonStub";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  MEDICAL_HISTORIES_API_TIMEOUT_MS,
  medicalHistoriesApiBaseUrl,
  setBookingSuspension,
} from "./medicalHistoriesApi";

vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));

beforeEach(() => httpStub.reset());
afterEach(() => {
  vi.unstubAllEnvs();
});

const PRACTICE = "6650bb0000000000000000bb";
const AT = new Date("2026-12-01T10:00:00.000Z");

describe("medicalHistoriesApiBaseUrl", () => {
  it("goes through the gateway on https://localhost:3000 outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(medicalHistoriesApiBaseUrl()).toBe(
      "https://localhost:3000/api/v1/medical-histories"
    );
  });

  it("uses the service on the internal network in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(medicalHistoriesApiBaseUrl()).toBe(
      "http://medical-histories:3000/api/v1/medical-histories"
    );
  });
});

describe("setBookingSuspension", () => {
  it("posts the suspension and its time", async () => {
    vi.stubEnv("NODE_ENV", "development");

    await setBookingSuspension(PRACTICE, true, AT);

    const [call] = httpStub.calls;
    expect(call.url).toBe(
      "https://localhost:3000/api/v1/medical-histories/booking-settings/suspension"
    );
    expect(call.body).toEqual({ suspended: true, changedAt: "2026-12-01T10:00:00.000Z" });
    expect(call.options.timeoutMs).toBe(MEDICAL_HISTORIES_API_TIMEOUT_MS);
    expect(call.options.rejectUnauthorized).toBe(false);
  });

  it("checks the certificate in production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await setBookingSuspension(PRACTICE, false, AT);

    expect(httpStub.calls[0].options.rejectUnauthorized).toBe(true);
  });

  it("sends a 60-second practices service token for that practice with only BOOKING_SUSPENSIONS", async () => {
    await setBookingSuspension(PRACTICE, true, AT);

    const payload = validateTokenSecure(
      httpStub.calls[0].options.headers!.Authorization
    ) as ReturnType<typeof validateTokenSecure> & { exp: number; iat: number };
    expect(payload).toMatchObject({
      userId: "service:practices",
      practiceId: PRACTICE,
      role: {
        name: SERVICE_ROLE_NAME,
        accessResources: [{ accessPrivilege: "WRITE_ALL", resource: "BOOKING_SUSPENSIONS" }],
      },
    });
    expect(payload.exp - payload.iat).toBe(60);
  });

  it("rejects on any answer but 200, naming the status and the message", async () => {
    httpStub.answer = { status: 403, body: { message: "Only a service may call this route" } };

    await expect(setBookingSuspension(PRACTICE, true, AT)).rejects.toThrow(
      "The medical-histories API answered 403: Only a service may call this route"
    );
  });

  it("rejects on a network error or a timeout", async () => {
    httpStub.failWith = new Error("timeout");

    await expect(setBookingSuspension(PRACTICE, true, AT)).rejects.toThrow("timeout");
  });
});
