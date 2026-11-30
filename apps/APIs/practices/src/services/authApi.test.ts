import { SERVICE_ROLE_NAME } from "@nizar-repo/route-protection";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import { httpStub } from "test/httpJsonStub";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUTH_API_TIMEOUT_MS,
  authApiBaseUrl,
  grantDoctorMembership,
} from "./authApi";

vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));

beforeEach(() => httpStub.reset());
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("authApiBaseUrl", () => {
  it("goes through the gateway on https://localhost:3000 outside production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(authApiBaseUrl()).toBe("https://localhost:3000/api/v1/auth");
  });

  it("uses the auth service on the internal network in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(authApiBaseUrl()).toBe("http://auth:3000/api/v1/auth");
  });
});

describe("grantDoctorMembership", () => {
  it("posts the practice to the user's practice-membership route", async () => {
    vi.stubEnv("NODE_ENV", "development");

    await grantDoctorMembership("6650aa0000000000000000aa", "6650bb0000000000000000bb");

    expect(httpStub.calls).toHaveLength(1);
    const [call] = httpStub.calls;
    expect(call.url).toBe(
      "https://localhost:3000/api/v1/auth/users/6650aa0000000000000000aa/practice-membership"
    );
    expect(call.body).toEqual({ practiceId: "6650bb0000000000000000bb" });
    expect(call.options.timeoutMs).toBe(AUTH_API_TIMEOUT_MS);
    // The dev gateway's certificate is self-signed, as for server-sdk.
    expect(call.options.rejectUnauthorized).toBe(false);
  });

  it("checks the certificate in production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await grantDoctorMembership("u1", "p1");

    expect(httpStub.calls[0].options.rejectUnauthorized).toBe(true);
  });

  it("sends a 60-second service token of the practices API with only PRACTICE_MEMBERSHIPS", async () => {
    await grantDoctorMembership("u1", "p1");

    const payload = validateTokenSecure(
      httpStub.calls[0].options.headers!.Authorization
    ) as ReturnType<typeof validateTokenSecure> & { exp: number; iat: number };
    expect(payload).toMatchObject({
      userId: "service:practices",
      role: {
        name: SERVICE_ROLE_NAME,
        accessResources: [{ accessPrivilege: "WRITE_ALL", resource: "PRACTICE_MEMBERSHIPS" }],
      },
    });
    expect(payload).not.toHaveProperty("practiceId");
    expect(payload.exp - payload.iat).toBe(60);
  });

  it("mints a new token for every call", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-12-01T08:00:00.000Z"));
      await grantDoctorMembership("u1", "p1");
      vi.setSystemTime(new Date("2026-12-01T09:00:00.000Z"));
      await grantDoctorMembership("u1", "p1");
    } finally {
      vi.useRealTimers();
    }

    const [first, second] = httpStub.calls.map((call) => call.options.headers!.Authorization);
    expect(first).not.toBe(second);
  });

  it("encodes the user id in the path", async () => {
    await grantDoctorMembership("a/b?c", "p1");

    expect(httpStub.calls[0].url).toMatch(/\/users\/a%2Fb%3Fc\/practice-membership$/);
  });

  it("rejects with the status and message when the auth API refuses", async () => {
    httpStub.answer = { status: 409, body: { message: "The account already belongs to another practice" } };

    await expect(grantDoctorMembership("u1", "p1")).rejects.toThrow(
      "The auth API answered 409: The account already belongs to another practice"
    );
  });

  it("rejects when the call fails or times out", async () => {
    httpStub.failWith = new Error("No answer within 10000 ms");

    await expect(grantDoctorMembership("u1", "p1")).rejects.toThrow("No answer");
  });
});
