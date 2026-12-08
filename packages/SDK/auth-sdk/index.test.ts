import ApiSDK, {
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "@nizar-repo/server-sdk";
import type { Jsonified } from "@nizar-repo/server-sdk/json";
import { beforeEach, describe, expect, expectTypeOf, it, type Mock, vi } from "vitest";

import { AuthSDK } from "./index";

const BASE = "http://gateway.test/api/v1/auth";

let adapter: Mock<AxiosAdapter>;
let api: ApiSDK;
let sdk: AuthSDK;

const lastRequest = () =>
  adapter.mock.calls[adapter.mock.calls.length - 1][0] as InternalAxiosRequestConfig;

const bodyOf = (config: InternalAxiosRequestConfig) =>
  JSON.parse(config.data as string);

beforeEach(() => {
  adapter = vi.fn<AxiosAdapter>(async (config) => ({
    data: { accessToken: "token-1", email: "a@b.co", username: "ann" },
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  }));
  api = new ApiSDK({ hostname: "http://gateway.test/api", force: true });
  api.api.defaults.adapter = adapter;
  sdk = new AuthSDK(api);
});

describe("AuthSDK requests", () => {
  it("classicSignIn posts the credentials to /auth/classic/login", async () => {
    const body = { email: "a@b.co", password: "hash" };
    await sdk.classicSignIn({ body });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/auth/classic/login`);
    expect(bodyOf(lastRequest())).toEqual(body);
  });

  it("classicSignIn returns the response body", async () => {
    await expect(
      sdk.classicSignIn({ body: { email: "a@b.co", password: "x" } })
    ).resolves.toEqual({ accessToken: "token-1", email: "a@b.co", username: "ann" });
  });

  it("classicSignIn uses the returned access token as bearer token afterwards", async () => {
    await sdk.classicSignIn({ body: { email: "a@b.co", password: "x" } });
    await sdk.getRoles();
    expect(lastRequest().headers.Authorization).toBe("Bearer token-1");
  });

  it("classicSignUp posts the account to /auth/classic/sign-up", async () => {
    const body = { email: "a@b.co", password: "hash", username: "ann" };
    await sdk.classicSignUp({ body });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/auth/classic/sign-up`);
    expect(bodyOf(lastRequest())).toEqual(body);
  });

  it("classicSignUp uses the returned access token as bearer token afterwards", async () => {
    await sdk.classicSignUp({
      body: { email: "a@b.co", password: "x", username: "ann" },
    });
    await sdk.getMe();
    expect(lastRequest().headers.Authorization).toBe("Bearer token-1");
  });

  it("has no way to renew from an access token alone any more", () => {
    expect(sdk).not.toHaveProperty("refreshAccessToken");
  });

  it("refresh posts the refresh token to /auth/refresh", async () => {
    await sdk.refresh({ body: { refreshToken: "sid.secret" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/auth/refresh`);
    expect(bodyOf(lastRequest())).toEqual({ refreshToken: "sid.secret" });
  });

  it("refresh uses the new access token as bearer token afterwards", async () => {
    await sdk.refresh({ body: { refreshToken: "sid.secret" } });
    await sdk.getMe();
    expect(lastRequest().headers.Authorization).toBe("Bearer token-1");
  });

  it("logout posts the refresh token to /auth/logout", async () => {
    await sdk.logout({ body: { refreshToken: "sid.secret" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/auth/logout`);
    expect(bodyOf(lastRequest())).toEqual({ refreshToken: "sid.secret" });
  });

  it("logoutAll posts to /auth/logout-all with the bearer token", async () => {
    api.setBearerToken("access-1");
    await sdk.logoutAll();
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/auth/logout-all`);
    expect(lastRequest().headers.Authorization).toBe("Bearer access-1");
  });

  it("confirmEmail posts the token to /auth/email/confirm", async () => {
    await sdk.confirmEmail({ body: { token: "t".repeat(43) } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/auth/email/confirm`);
    expect(bodyOf(lastRequest())).toEqual({ token: "t".repeat(43) });
  });

  it("resendEmailLink posts the purpose to /auth/email/resend (an empty body by default)", async () => {
    await sdk.resendEmailLink();
    expect(lastRequest().url).toBe(`${BASE}/auth/email/resend`);
    expect(bodyOf(lastRequest())).toEqual({});
    await sdk.resendEmailLink({ body: { purpose: "email-change" } });
    expect(bodyOf(lastRequest())).toEqual({ purpose: "email-change" });
  });

  it("forgotPassword posts the email to /auth/password/forgot", async () => {
    await sdk.forgotPassword({ body: { email: "a@example.test" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/auth/password/forgot`);
    expect(bodyOf(lastRequest())).toEqual({ email: "a@example.test" });
  });

  it("resetPassword posts the token and the new password to /auth/password/reset", async () => {
    await sdk.resetPassword({ body: { token: "t".repeat(43), password: "New-pass1!" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/auth/password/reset`);
    expect(bodyOf(lastRequest())).toEqual({ token: "t".repeat(43), password: "New-pass1!" });
  });

  it("cancelPendingEmail deletes /users/me/pending-email", async () => {
    await sdk.cancelPendingEmail();
    expect(lastRequest().method).toBe("delete");
    expect(lastRequest().url).toBe(`${BASE}/users/me/pending-email`);
  });

  it("getRoles gets the roles under the auth base URL", async () => {
    await sdk.getRoles();
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/roles`);
  });

  it("createRole posts the role to /roles", async () => {
    const body = { name: "DOCTOR", accessResources: [] };
    await sdk.createRole({ body });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/roles`);
    expect(bodyOf(lastRequest())).toEqual(body);
  });

  it("getRole gets /roles/:id", async () => {
    await sdk.getRole({ params: { id: "r1" } });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/roles/r1`);
  });

  it("editRole patches /roles/:id with the body", async () => {
    await sdk.editRole({ params: { id: "r1" }, body: { name: "NEW" } });
    expect(lastRequest().method).toBe("patch");
    expect(lastRequest().url).toBe(`${BASE}/roles/r1`);
    expect(bodyOf(lastRequest())).toEqual({ name: "NEW" });
  });

  it("deleteRole deletes /roles/:id", async () => {
    await sdk.deleteRole({ params: { id: "r1" } });
    expect(lastRequest().method).toBe("delete");
    expect(lastRequest().url).toBe(`${BASE}/roles/r1`);
  });

  it("assignRole posts to /roles/assign-role", async () => {
    await sdk.assignRole({ body: { userId: "u1", roleId: "r1" } });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/roles/assign-role`);
    expect(bodyOf(lastRequest())).toEqual({ userId: "u1", roleId: "r1" });
  });

  it("getUsers gets the users under the auth base URL", async () => {
    await sdk.getUsers();
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/users`);
  });

  it("createUser posts the user to /users", async () => {
    const body = { email: "a@b.co", username: "ann" };
    await sdk.createUser({ body });
    expect(lastRequest().method).toBe("post");
    expect(lastRequest().url).toBe(`${BASE}/users`);
    expect(bodyOf(lastRequest())).toEqual({ email: "a@b.co", username: "ann" });
  });

  it("getUser gets /users/:id", async () => {
    await sdk.getUser({ params: { id: "u1" } });
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/users/u1`);
  });

  it("editUser patches /users/:id with the body", async () => {
    await sdk.editUser({ params: { id: "u1" }, body: { username: "bob" } });
    expect(lastRequest().method).toBe("patch");
    expect(lastRequest().url).toBe(`${BASE}/users/u1`);
    expect(bodyOf(lastRequest())).toEqual({ username: "bob" });
  });

  it("deleteUser deletes /users/:id", async () => {
    await sdk.deleteUser({ params: { id: "u1" } });
    expect(lastRequest().method).toBe("delete");
    expect(lastRequest().url).toBe(`${BASE}/users/u1`);
  });

  it("getMe gets /users/me", async () => {
    await sdk.getMe();
    expect(lastRequest().method).toBe("get");
    expect(lastRequest().url).toBe(`${BASE}/users/me`);
  });

  it("editMe patches /users/me with the body", async () => {
    await sdk.editMe({ body: { username: "bob" } });
    expect(lastRequest().method).toBe("patch");
    expect(lastRequest().url).toBe(`${BASE}/users/me`);
    expect(bodyOf(lastRequest())).toEqual({ username: "bob" });
  });
});

describe("AuthSDK base URL", () => {
  it("uses the internal service address on the server when the base URL is not forced", async () => {
    const unforced = new ApiSDK({ force: false });
    unforced.api.defaults.adapter = adapter;
    await new AuthSDK(unforced).getRoles();
    expect(lastRequest().url).toBe("http://auth:3000/api/v1/auth/roles");
  });

  it("keeps each instance on its own base URL", async () => {
    const other = new ApiSDK({ hostname: "http://other.test/api", force: true });
    other.api.defaults.adapter = adapter;
    new AuthSDK(other);
    await sdk.getRoles();
    expect(lastRequest().url).toBe(`${BASE}/roles`);
  });
});

/** What each method of an SDK resolves to. */
type Answers<Sdk> = {
  [Method in keyof Sdk]: Sdk[Method] extends (...args: never[]) => Promise<infer Answer>
    ? Answer
    : never;
};

describe("AuthSDK answer types", () => {
  it("every method answers JSON (ids and dates as strings): its answer is its own JSON form", () => {
    expectTypeOf<Answers<AuthSDK>>().toEqualTypeOf<Jsonified<Answers<AuthSDK>>>();
  });
});
