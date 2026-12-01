// @vitest-environment node
import ApiSDK from "@nizar-repo/server-sdk";
import { FakeCookieStore } from "testing/cookies";
import { signToken } from "testing/jwt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookies } from "next/headers";

import { UNREACHABLE_MESSAGE } from "helpers/applications.server";

import { GET, POST } from "./route";

vi.mock("server-only", () => ({}));
// The CSRF check is tested in helpers/requestProtection.test.ts, which also
// calls every state-changing handler of every route file from another origin.
vi.mock("helpers/requestProtection.server", () => ({ refuseCrossSite: vi.fn(async () => null) }));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn(async () => new Headers()) }));

/** The SDK the route builds per call: records the token and the request. */
const { calls, answer } = vi.hoisted(() => ({
  calls: [] as { token?: string; config: Record<string, unknown> }[],
  answer: { current: (() => Promise.resolve({ status: 200, data: [] })) as () => Promise<unknown> },
}));
vi.mock("sdks", () => ({
  createApi: (token?: string) => ({
    mainApi: {
      baseURL: { hostname: "https://gateway.test/api", force: true },
      api: {
        request: (config: Record<string, unknown>) => {
          calls.push({ token, config });
          return answer.current();
        },
      },
    },
  }),
}));

const SECRET = "client-test-secret-0123456789abcdef";

const signedIn = async (payload: Record<string, unknown> = { userId: "u1", role: { name: "USER", accessResources: [] } }) => {
  const token = await signToken({ secret: SECRET, payload });
  vi.mocked(cookies).mockResolvedValue(new FakeCookieStore({ "__Host-AUTH_SESSION": token }) as never);
  return token;
};

/** A real axios error carrying the API's answer (axios's fetch adapter makes it). */
const apiError = async (status: number, data: unknown): Promise<unknown> => {
  const api = new ApiSDK({ hostname: "http://gateway.test/api", force: true });
  api.api.defaults.adapter = "fetch";
  api.api.defaults.env = {
    ...api.api.defaults.env,
    fetch: async () =>
      new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
  } as never;
  return api.api.get("http://gateway.test/api").catch((error: unknown) => error);
};

const post = (body: unknown, raw = false) =>
  POST(
    new Request("https://localhost/api/application", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: raw ? (body as string) : JSON.stringify(body),
    })
  );

const get = () => GET(new Request("https://localhost/api/application"));

const body = {
  practiceName: "Smile Street",
  address: { city: "Tunis", street: "1 Rue de Rome" },
  phoneNumber: "71 000 000",
  licenceNumber: "TN-1",
};

beforeEach(() => {
  process.env.JWT_SECRET_KEY = SECRET;
  calls.length = 0;
  answer.current = () => Promise.resolve({ status: 200, data: [] });
});
afterEach(() => {
  delete process.env.JWT_SECRET_KEY;
  vi.mocked(cookies).mockReset();
});

describe("GET /api/application", () => {
  it("answers 401 without a session and calls nothing", async () => {
    vi.mocked(cookies).mockResolvedValue(new FakeCookieStore() as never);

    const response = await get();

    expect(response.status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("answers 401 for a token with a bad signature", async () => {
    const token = await signToken({ secret: "another-secret-0123456789abcdef0123" });
    vi.mocked(cookies).mockResolvedValue(new FakeCookieStore({ "__Host-AUTH_SESSION": token }) as never);

    expect((await get()).status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("asks the practices API for the session's applications with the session's token", async () => {
    const token = await signedIn();
    answer.current = () => Promise.resolve({ status: 200, data: [{ _id: "a1", status: "PENDING" }] });

    const response = await get();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      applications: [{ _id: "a1", status: "PENDING" }],
      hasDashboardAccess: false,
    });
    expect(calls).toEqual([
      {
        token,
        config: { method: "get", url: "https://gateway.test/api/v1/practices/applications/mine" },
      },
    ]);
  });

  it.each([
    ["a doctor (READ_ALL on PATIENTS)", { name: "DOCTOR", accessResources: [{ resource: "PATIENTS", accessPrivilege: "READ_ALL" }] }, true],
    ["GOD", { name: "GOD", accessResources: [] }, true],
    ["a USER", { name: "USER", accessResources: [] }, false],
    ["a USER with READ on PATIENTS only", { name: "USER", accessResources: [{ resource: "PATIENTS", accessPrivilege: "READ" }] }, false],
  ])("tells whether %s has dashboard access", async (_case, role, expected) => {
    await signedIn({ userId: "u1", role });

    const response = await get();

    expect((await response.json()).hasDashboardAccess).toBe(expected);
  });

  it("passes on the API's error answer", async () => {
    await signedIn();
    answer.current = async () => {
      throw await apiError(403, { message: "Nope" });
    };

    const response = await get();

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ message: "Nope" });
  });

  it("answers 502 when the practices API cannot be reached", async () => {
    await signedIn();
    answer.current = () => Promise.reject(new Error("connect ECONNREFUSED"));

    const response = await get();

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ message: UNREACHABLE_MESSAGE });
  });
});

describe("POST /api/application", () => {
  it("answers 401 without a session and sends nothing", async () => {
    vi.mocked(cookies).mockResolvedValue(new FakeCookieStore() as never);

    expect((await post(body)).status).toBe(401);
    expect(calls).toHaveLength(0);
  });

  it("sends the application fields only, with the session's token, and passes on 201", async () => {
    const token = await signedIn();
    answer.current = () => Promise.resolve({ status: 201, data: { _id: "a1", status: "PENDING" } });

    const response = await post({
      ...body,
      userId: "someone-else",
      status: "APPROVED",
      role: "DOCTOR",
      address: { ...body.address, extra: "x" },
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ _id: "a1", status: "PENDING" });
    expect(calls).toHaveLength(1);
    expect(calls[0].token).toBe(token);
    expect(calls[0].config.method).toBe("post");
    expect(calls[0].config.url).toBe("https://gateway.test/api/v1/practices/applications");
    expect(JSON.parse(JSON.stringify(calls[0].config.data))).toEqual(body);
  });

  it("passes on a refusal with its status and message", async () => {
    await signedIn();
    answer.current = async () => {
      throw await apiError(409, { message: "You already have a pending application" });
    };

    const response = await post(body);

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ message: "You already have a pending application" });
  });

  it("answers 400 for a body that is not JSON", async () => {
    await signedIn();

    const response = await post("{", true);

    expect(response.status).toBe(400);
    expect(calls).toHaveLength(0);
  });
});
