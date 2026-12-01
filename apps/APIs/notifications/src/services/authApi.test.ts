import { SERVICE_ROLE_NAME } from "@nizar-repo/route-protection";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import { httpStub } from "test/httpJsonStub";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUTH_API_TIMEOUT_MS, authApiBaseUrl, getUserContact } from "./authApi";

vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));

beforeEach(() => httpStub.reset());
afterEach(() => vi.unstubAllEnvs());

const CONTACT = {
  email: "amira@example.test",
  username: "amira",
  fullName: "Amira Ben Salah",
  emailConfirmed: true,
  pendingEmail: "new@example.test",
};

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

describe("getUserContact", () => {
  it("reads the account's contact route and answers the contact", async () => {
    vi.stubEnv("NODE_ENV", "development");
    httpStub.answer = { status: 200, body: CONTACT };

    expect(await getUserContact("6650aa0000000000000000aa")).toEqual(CONTACT);

    const [call] = httpStub.calls;
    expect(call.url).toBe("https://localhost:3000/api/v1/auth/users/6650aa0000000000000000aa/contact");
    expect(call.options.method ?? "GET").toBe("GET");
    expect(call.options.timeoutMs).toBe(AUTH_API_TIMEOUT_MS);
    expect(call.options.rejectUnauthorized).toBe(false);
  });

  it("checks the certificate in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    httpStub.answer = { status: 200, body: CONTACT };

    await getUserContact("u1");

    expect(httpStub.calls[0].options.rejectUnauthorized).toBe(true);
  });

  it("sends a 60-second service token of the notifications API with only USER_CONTACTS", async () => {
    httpStub.answer = { status: 200, body: CONTACT };

    await getUserContact("u1");

    const payload = validateTokenSecure(httpStub.calls[0].options.headers!.Authorization) as ReturnType<
      typeof validateTokenSecure
    > & { exp: number; iat: number };
    expect(payload).toMatchObject({
      userId: "service:notifications",
      role: {
        name: SERVICE_ROLE_NAME,
        accessResources: [{ accessPrivilege: "READ_ALL", resource: "USER_CONTACTS" }],
      },
    });
    expect(payload.exp - payload.iat).toBe(60);
  });

  it("encodes the user id in the path", async () => {
    httpStub.answer = { status: 200, body: CONTACT };

    await getUserContact("a/b?c");

    expect(httpStub.calls[0].url).toMatch(/\/users\/a%2Fb%3Fc\/contact$/);
  });

  it("answers null for an account that does not exist", async () => {
    httpStub.answer = { status: 404, body: { message: "User Not Found!" } };

    expect(await getUserContact("u1")).toBeNull();
  });

  it("rejects any other 404, which is not about the account", async () => {
    httpStub.answer = { status: 404, body: { message: "Route not found" } };

    await expect(getUserContact("u1")).rejects.toMatchObject({ name: "AuthApiError", status: 404 });
  });

  it.each([
    [500, { message: "Internal" }],
    [403, { message: "Only a service may call this route" }],
    [200, { email: 12 }],
    [200, "not json"],
  ])("rejects a %s answer that is not a contact", async (status, body) => {
    httpStub.answer = { status, body };

    await expect(getUserContact("u1")).rejects.toMatchObject({ name: "AuthApiError", status });
  });

  it("rejects when the call fails or times out", async () => {
    httpStub.failWith = new Error("No answer within 10000 ms");

    await expect(getUserContact("u1")).rejects.toThrow("No answer");
  });
});
