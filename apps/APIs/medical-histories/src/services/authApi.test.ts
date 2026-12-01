import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { httpStub } from "test/httpJsonStub";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AUTH_API_TIMEOUT_MS, authApiBaseUrl, AuthApiError, isAccountEmailConfirmed } from "./authApi";

afterEach(() => vi.unstubAllEnvs());

const payloadOf = (authorization: unknown) =>
  JSON.parse(
    Buffer.from(String(authorization).replace(/^Bearer /, "").split(".")[1], "base64url").toString("utf8")
  );

describe("authApiBaseUrl", () => {
  it("goes through the gateway outside production and to the auth service in production", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(authApiBaseUrl()).toBe("https://localhost:3000/api/v1/auth");
    vi.stubEnv("NODE_ENV", "production");
    expect(authApiBaseUrl()).toBe("http://auth:3000/api/v1/auth");
  });
});

describe("isAccountEmailConfirmed", () => {
  it("asks the email-confirmation route with a 60-second token carrying only READ_ALL on EMAIL_CONFIRMATIONS", async () => {
    vi.stubEnv("NODE_ENV", "development");
    httpStub.answer = { status: 200, body: { emailConfirmed: true } };

    expect(await isAccountEmailConfirmed("6650aa0000000000000000aa")).toBe(true);

    const [call] = httpStub.calls;
    expect(call.url).toBe("https://localhost:3000/api/v1/auth/users/6650aa0000000000000000aa/email-confirmation");
    expect(call.options.timeoutMs).toBe(AUTH_API_TIMEOUT_MS);
    expect(call.options.rejectUnauthorized).toBe(false);
    const payload = payloadOf(call.options.headers?.Authorization);
    expect(payload.userId).toBe("service:medical-histories");
    expect(payload.role.accessResources).toEqual([
      { accessPrivilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.EMAIL_CONFIRMATIONS },
    ]);
    expect(payload).not.toHaveProperty("practiceId");
  });

  it("checks the certificate in production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    await isAccountEmailConfirmed("u1");

    expect(httpStub.calls[0].options.rejectUnauthorized).toBe(true);
  });

  it("answers false when the auth API says false", async () => {
    httpStub.answer = { status: 200, body: { emailConfirmed: false } };

    expect(await isAccountEmailConfirmed("u1")).toBe(false);
  });

  it.each([
    ["a 404", { status: 404, body: { message: "User Not Found!" } }],
    ["a 403", { status: 403, body: { message: "Only a service may call this route" } }],
    ["a 200 without the boolean", { status: 200, body: {} }],
    ["a 200 with a string", { status: 200, body: { emailConfirmed: "true" } }],
  ])("rejects on %s (the caller fails closed)", async (_case, answer) => {
    httpStub.answer = answer;

    await expect(isAccountEmailConfirmed("u1")).rejects.toBeInstanceOf(AuthApiError);
  });

  it("rejects when the auth API cannot be reached", async () => {
    httpStub.failWith = new Error("connect ECONNREFUSED");

    await expect(isAccountEmailConfirmed("u1")).rejects.toBeInstanceOf(AuthApiError);
  });
});
