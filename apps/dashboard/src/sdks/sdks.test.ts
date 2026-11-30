import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Api, { updateApiToken } from ".";
import { setSessionLostListener } from "./sessionRenewal";

const bearer = () => Api.mainApi.api.defaults.headers.common.Authorization;

const clear = () => {
  document.cookie =
    "API_TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; Secure";
  Api.mainApi.setBearerToken(null);
};

beforeEach(clear);
afterEach(clear);

describe("dashboard SDKs", () => {
  it("exposes the auth, patients, medical histories and practices SDKs on one api", () => {
    expect(Api.authSDK).toBeDefined();
    expect(Api.patientsSDK).toBeDefined();
    expect(Api.medicalHistoriesSDK).toBeDefined();
    expect(Api.practicesSDK).toBeDefined();
  });

  it("sends the practices SDK's requests with the shared bearer token", () => {
    document.cookie = "API_TOKEN=abc.def.ghi; path=/; Secure";
    updateApiToken();
    // Every domain SDK shares mainApi's axios instance and its headers.
    expect(
      (Api.practicesSDK as unknown as { api: typeof Api.mainApi.api }).api.defaults
        .headers.common.Authorization
    ).toBe("Bearer abc.def.ghi");
  });

  it("sends no bearer token while the API_TOKEN cookie is missing", () => {
    updateApiToken();
    expect(bearer()).toBeUndefined();
  });

  it("uses the API_TOKEN cookie as bearer token", () => {
    document.cookie = "API_TOKEN=abc.def.ghi; path=/; Secure";
    updateApiToken();
    expect(bearer()).toBe("Bearer abc.def.ghi");
  });
});

describe("a 401 from an API (the access token expired)", () => {
  type Config = { url?: string; headers?: { get?: (name: string) => unknown; Authorization?: unknown } };
  const authorizationOf = (config: Config) =>
    (config.headers?.get?.("Authorization") ?? config.headers?.Authorization) as string | undefined;

  /** The API answers 401 to `expired` tokens and 200 to anything else. */
  const serveApi = (expired: string[]) => {
    const seen: (string | undefined)[] = [];
    Api.mainApi.api.defaults.adapter = vi.fn(async (config: Config) => {
      const authorization = authorizationOf(config);
      seen.push(authorization);
      const status = expired.some((token) => authorization === `Bearer ${token}`) ? 401 : 200;
      if (status === 401)
        throw Object.assign(new Error("Unauthorized"), {
          config,
          response: { status, data: { message: "Token has expired" } },
        });
      return { data: { ok: true }, status, statusText: "OK", headers: {}, config };
    }) as never;
    return seen;
  };

  const renewal = (answer: { ok: boolean; body: unknown }, newToken?: string) => {
    const fetchMock = vi.fn(async () => {
      if (newToken) document.cookie = `API_TOKEN=${newToken}; path=/; Secure`;
      return { ok: answer.ok, json: async () => answer.body } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  let lost: ReturnType<typeof vi.fn<() => void>>;
  beforeEach(() => {
    lost = vi.fn<() => void>();
    setSessionLostListener(lost);
    document.cookie = "API_TOKEN=old.token.x; path=/; Secure";
    updateApiToken();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    setSessionLostListener(() => {});
  });

  it("renews through /api/session once and retries once with the new token", async () => {
    const seen = serveApi(["old.token.x"]);
    const fetchMock = renewal({ ok: true, body: { sessionStatus: "SESSION_UPDATED" } }, "new.token.y");

    const result = await Api.mainApi.api.get("https://gateway.test/api/v1/patients/patients");

    expect(result.data).toEqual({ ok: true });
    expect(seen).toEqual(["Bearer old.token.x", "Bearer new.token.y"]);
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/session", expect.objectContaining({ method: "PUT" }));
    expect(bearer()).toBe("Bearer new.token.y");
    expect(lost).not.toHaveBeenCalled();
  });

  it("gives up after one retry and reports the session as lost", async () => {
    const seen = serveApi(["old.token.x", "new.token.y"]);
    renewal({ ok: true, body: { sessionStatus: "SESSION_UPDATED" } }, "new.token.y");

    await expect(Api.mainApi.api.get("https://gateway.test/api/v1/patients/patients")).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(seen).toHaveLength(2);
    expect(lost).toHaveBeenCalledOnce();
  });

  it("does not retry when the session is over", async () => {
    const seen = serveApi(["old.token.x"]);
    renewal({ ok: true, body: { sessionStatus: "SESSION_DELETED" } });

    await expect(Api.mainApi.api.get("https://gateway.test/api/v1/acts")).rejects.toBeTruthy();
    expect(seen).toHaveLength(1);
    expect(lost).toHaveBeenCalledOnce();
  });

  it("shares one renewal between calls that get a 401 at the same time", async () => {
    serveApi(["old.token.x"]);
    const fetchMock = renewal({ ok: true, body: { sessionStatus: "SESSION_UPDATED" } }, "new.token.y");

    await Promise.all([
      Api.mainApi.api.get("https://gateway.test/a"),
      Api.mainApi.api.get("https://gateway.test/b"),
      Api.mainApi.api.get("https://gateway.test/c"),
    ]);

    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("leaves a refused login alone (its 401 is an answer, not an expired session)", async () => {
    serveApi(["old.token.x"]);
    const fetchMock = renewal({ ok: true, body: { sessionStatus: "SESSION_UPDATED" } });

    await expect(
      Api.mainApi.api.post("https://gateway.test/api/v1/auth/auth/classic/login", {})
    ).rejects.toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(lost).not.toHaveBeenCalled();
  });

  it("never calls the auth API to renew: only the session route, which holds the refresh cookie", async () => {
    const seen = serveApi(["old.token.x"]);
    const fetchMock = renewal({ ok: true, body: { sessionStatus: "SESSION_UPDATED" } }, "new.token.y");

    await Api.mainApi.api.get("https://gateway.test/api/v1/patients/patients");

    expect(fetchMock.mock.calls.map((call) => (call as unknown[])[0])).toEqual(["/api/session"]);
    expect(seen).toHaveLength(2);
  });
});

describe("an access token about to expire", () => {
  const jwt = (exp: number) =>
    `${btoa(JSON.stringify({ alg: "HS256" }))}.${btoa(JSON.stringify({ exp }))
      .replace(/=+$/, "")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")}.sig`;

  afterEach(() => vi.unstubAllGlobals());

  it("is renewed before the call, so the call never meets a 401", async () => {
    const expired = jwt(Math.floor(Date.now() / 1000) - 5);
    const fresh = jwt(Math.floor(Date.now() / 1000) + 900);
    document.cookie = `API_TOKEN=${expired}; path=/; Secure`;
    updateApiToken();
    const fetchMock = vi.fn(async () => {
      document.cookie = `API_TOKEN=${fresh}; path=/; Secure`;
      return { ok: true, json: async () => ({ sessionStatus: "SESSION_UPDATED" }) } as Response;
    });
    vi.stubGlobal("fetch", fetchMock);
    const seen: unknown[] = [];
    Api.mainApi.api.defaults.adapter = vi.fn(async (config: { headers: { get: (n: string) => unknown } }) => {
      seen.push(config.headers.get("Authorization"));
      return { data: {}, status: 200, statusText: "OK", headers: {}, config };
    }) as never;

    await Api.mainApi.api.get("https://gateway.test/api/v1/acts");

    expect(fetchMock).toHaveBeenCalledOnce();
    expect(seen).toEqual([`Bearer ${fresh}`]);
  });

  it("is used as it is while it has time left", async () => {
    const valid = jwt(Math.floor(Date.now() / 1000) + 600);
    document.cookie = `API_TOKEN=${valid}; path=/; Secure`;
    updateApiToken();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    Api.mainApi.api.defaults.adapter = vi.fn(async (config: unknown) => ({
      data: {},
      status: 200,
      statusText: "OK",
      headers: {},
      config,
    })) as never;

    await Api.mainApi.api.get("https://gateway.test/api/v1/acts");

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
