import {
  CSRF_HEADER,
  CSRF_TOKEN_COOKIE,
} from "@nizar-repo/auth-types/security/cookies";
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from "@nizar-repo/server-sdk";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Api from ".";
import { accessTokenExpiresAt, rememberClaims, setSessionLostListener } from "./sessionRenewal";

/** The request adapter axios takes: what the test serves the API with. */
type Adapter = Extract<
  Exclude<NonNullable<typeof Api.mainApi.api.defaults.adapter>, readonly unknown[]>,
  (...args: never[]) => unknown
>;
type Config = Parameters<Adapter>[0];
const header = (config: Config, name: string) => config.headers?.get?.(name) as string | undefined;

/** The API, as the browser reaches it with its cookie: 401 while `expired()` says so. */
const serveApi = (expired: () => boolean = () => false) => {
  const seen: { method?: string; authorization?: string; csrf?: string }[] = [];
  const adapter: Adapter = async (config) => {
    seen.push({
      method: config.method,
      authorization: header(config, "Authorization"),
      csrf: header(config, CSRF_HEADER),
    });
    if (expired())
      throw Object.assign(new Error("Unauthorized"), {
        config,
        response: { status: 401, data: { message: "Authorization header is required" } },
      });
    return { data: { ok: true }, status: 200, statusText: "OK", headers: {}, config };
  };
  Api.mainApi.api.defaults.adapter = vi.fn(adapter);
  return seen;
};

const claims = (accessTokenExpiresAt: string) => ({
  userId: "u1",
  email: "doctor@example.com",
  username: "doctor",
  role: { name: "DOCTOR", accessResources: [] },
  practiceId: null,
  emailConfirmed: true,
  accessTokenExpiresAt,
  sessionExpiresAt: null,
});

/** PUT /api/session: renews (or not); the cookie jar gets a new CSRF value when `csrf` is given. */
const renewal = (answer: { ok: boolean; body: unknown }, csrf?: string) => {
  const fetchMock = vi.fn(async (_input: string, _init?: RequestInit) => {
    if (csrf) document.cookie = `__Host-CSRF_TOKEN=${csrf}; path=/; Secure`;
    return { ok: answer.ok, json: async () => answer.body } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

const renewed = (expiresAt = new Date(Date.now() + 15 * 60_000).toISOString()) => ({
  ok: true,
  body: { sessionStatus: "SESSION_UPDATED", userData: { email: "a@b.co", username: "ann" }, claims: claims(expiresAt) },
});

let lost: ReturnType<typeof vi.fn<() => void>>;
beforeEach(() => {
  lost = vi.fn<() => void>();
  setSessionLostListener(lost);
  rememberClaims(null);
  document.cookie = "__Host-CSRF_TOKEN=first-csrf; path=/; Secure";
});
afterEach(() => {
  vi.unstubAllGlobals();
  setSessionLostListener(() => {});
  document.cookie = "__Host-CSRF_TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure";
});

describe("dashboard SDKs", () => {
  it("exposes the auth, patients, medical histories and practices SDKs on one api", () => {
    expect(Api.authSDK).toBeDefined();
    expect(Api.patientsSDK).toBeDefined();
    expect(Api.medicalHistoriesSDK).toBeDefined();
    expect(Api.practicesSDK).toBeDefined();
  });

  it("send no Authorization header: the browser's httpOnly cookie authenticates", async () => {
    const seen = serveApi();
    Api.mainApi.setBearerToken("a.b.c");

    await Api.mainApi.api.get("/api/v1/patients/patients");
    await Api.mainApi.api.post("/api/v1/patients/patients", {});

    expect(seen.map((call) => call.authorization)).toEqual([undefined, undefined]);
    expect(Api.mainApi.api.defaults.headers.common.Authorization).toBeUndefined();
  });

  it("add the session's CSRF token to state-changing calls only", async () => {
    const seen = serveApi();

    for (const method of ["get", "post", "put", "patch", "delete"] as const)
      await Api.mainApi.api.request({ method, url: "/api/v1/medical-histories/acts" });

    expect(seen.map((call) => [call.method, call.csrf])).toEqual([
      ["get", undefined],
      ["post", "first-csrf"],
      ["put", "first-csrf"],
      ["patch", "first-csrf"],
      ["delete", "first-csrf"],
    ]);
  });

  it("use the same cookie and header names as the APIs and the Next server", () => {
    expect(CSRF_COOKIE_NAME).toBe(CSRF_TOKEN_COOKIE);
    expect(CSRF_HEADER_NAME).toBe(CSRF_HEADER);
  });
});

describe("a 401 from an API (the access token expired)", () => {
  it("renews through /api/session once (with the CSRF token) and retries once, reading the CSRF token again", async () => {
    let expired = true;
    const seen = serveApi(() => expired);
    const fetchMock = renewal(renewed(), "second-csrf");
    fetchMock.mockImplementation(async () => {
      expired = false;
      document.cookie = "__Host-CSRF_TOKEN=second-csrf; path=/; Secure";
      return { ok: true, json: async () => renewed().body } as Response;
    });

    const response = await Api.mainApi.api.post("/api/v1/patients/patients", {});

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/session");
    expect(init?.method).toBe("PUT");
    expect((init?.headers as Record<string, string>)[CSRF_HEADER]).toBe("first-csrf");
    expect(seen.map((call) => call.csrf)).toEqual(["first-csrf", "second-csrf"]);
    expect(lost).not.toHaveBeenCalled();
  });

  it("gives up after one retry and reports the session as lost", async () => {
    serveApi(() => true);
    renewal(renewed());

    await expect(Api.mainApi.api.get("/api/v1/patients/patients")).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it("does not retry when the session is over", async () => {
    const seen = serveApi(() => true);
    renewal({ ok: true, body: { sessionStatus: "SESSION_DELETED", userData: null } });

    await expect(Api.mainApi.api.get("/api/v1/patients/patients")).rejects.toBeTruthy();
    expect(seen).toHaveLength(1);
    expect(lost).toHaveBeenCalledTimes(1);
  });

  it("shares one renewal between calls that get a 401 at the same time", async () => {
    let expired = true;
    serveApi(() => expired);
    const fetchMock = renewal(renewed());
    fetchMock.mockImplementation(async () => {
      expired = false;
      return { ok: true, json: async () => renewed().body } as Response;
    });

    await Promise.all([
      Api.mainApi.api.get("/api/v1/patients/patients"),
      Api.mainApi.api.get("/api/v1/medical-histories/acts"),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("an access token about to expire (its expiry from the claims)", () => {
  it("is renewed before the call, so the call never meets a 401", async () => {
    rememberClaims(claims(new Date(Date.now() + 5_000).toISOString()));
    const seen = serveApi();
    const fetchMock = renewal(renewed());

    await Api.mainApi.api.get("/api/v1/patients/patients");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(seen).toHaveLength(1);
    expect(accessTokenExpiresAt()).toBeGreaterThan(Date.now() + 60_000);
  });

  it("is used as it is while it has time left", async () => {
    rememberClaims(claims(new Date(Date.now() + 10 * 60_000).toISOString()));
    serveApi();
    const fetchMock = renewal(renewed());

    await Api.mainApi.api.get("/api/v1/patients/patients");

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is not renewed when no expiry is known (signed out)", async () => {
    serveApi();
    const fetchMock = renewal(renewed());

    await Api.mainApi.api.get("/api/v1/practices/public/doctors");

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
