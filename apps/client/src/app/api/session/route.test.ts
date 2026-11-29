// @vitest-environment node
import { FakeCookieStore } from "testing/cookies";
import { FAKE_JWT } from "testing/jwt";
import { afterEach, describe, expect, it, vi } from "vitest";

import { cookies } from "next/headers";

import { DELETE, GET, POST, PUT } from "./route";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@nizar-repo/auth-sdk", () => ({
  AuthSDK: class {
    async refreshAccessToken() {
      return { accessToken: "new.token.value", email: "a@b.co", username: "ann" };
    }
  },
}));

const useStore = (store = new FakeCookieStore()) => {
  vi.mocked(cookies).mockResolvedValue(store as never);
  return store;
};

const post = (body: unknown, raw = false) =>
  POST(
    new Request("https://localhost/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: raw ? (body as string) : JSON.stringify(body),
    })
  );

const request = (method: string) =>
  new Request("https://localhost/api/session", { method });

afterEach(() => vi.mocked(cookies).mockReset());

describe("POST /api/session", () => {
  it("creates the session cookies from a well-formed JWT and answers 200", async () => {
    const store = useStore();
    const response = await post({ token: FAKE_JWT });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(store.get("AUTH_SESSION")!.value).toBe(FAKE_JWT);
    expect(store.get("API_TOKEN")!.value).toBe(FAKE_JWT);
    expect(store.get("AUTH_STATUS")!.value).toBe("authenticated");
  });

  it("accepts the base64url alphabet of real tokens", async () => {
    const store = useStore();
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOiJ1MS1fIn0.abc-DEF_123";
    expect((await post({ token })).status).toBe(200);
    expect(store.get("AUTH_SESSION")!.value).toBe(token);
  });

  it("answers 400 without a token", async () => {
    const store = useStore();
    const response = await post({});
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Token not provided" });
    expect(store.sets).toHaveLength(0);
  });

  it.each([
    ["an empty string", ""],
    ["a number", 42],
    ["an object", { a: 1 }],
    ["null", null],
  ])("answers 400 for a token that is %s", async (_name, token) => {
    const store = useStore();
    expect((await post({ token })).status).toBe(400);
    expect(store.sets).toHaveLength(0);
  });

  it.each([
    "not-a-jwt",
    "only.two",
    "a.b.c.d",
    "a..c",
    "a b.c.d",
    "<script>.alert.1",
    "a.b.c\n",
    "a.b.c=",
  ])("answers 400 for the malformed token %j", async (token) => {
    const store = useStore();
    const response = await post({ token });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Token is not a valid JWT" });
    expect(store.sets).toHaveLength(0);
  });

  it("answers 400 when the body is not JSON", async () => {
    const store = useStore();
    expect((await post("{not json", true)).status).toBe(400);
    expect(store.sets).toHaveLength(0);
  });

  it("answers 400 when the body is a JSON value that is not an object", async () => {
    useStore();
    expect((await post(null)).status).toBe(400);
    expect((await post("text")).status).toBe(400);
  });

  it("answers 500 when the cookies cannot be set", async () => {
    vi.mocked(cookies).mockRejectedValue(new Error("no store"));
    const response = await post({ token: FAKE_JWT });
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to create session" });
  });
});

describe("GET /api/session", () => {
  it("says a session exists, without handing out the token", async () => {
    useStore(new FakeCookieStore({ AUTH_SESSION: FAKE_JWT }));
    const response = await GET(request("GET"));
    const body = await response.json();
    expect(body).toEqual({ authenticated: true });
    expect(JSON.stringify(body)).not.toContain(FAKE_JWT);
  });

  it("says there is no session without the cookie", async () => {
    useStore();
    expect(await (await GET(request("GET"))).json()).toEqual({
      authenticated: false,
    });
  });
});

describe("PUT /api/session", () => {
  it("answers that there is no user when there is no session", async () => {
    useStore();
    expect(await (await PUT(request("PUT"))).json()).toEqual({
      success: false,
      userData: null,
    });
  });

  it("refreshes the session and answers with the user", async () => {
    const store = useStore(new FakeCookieStore({ AUTH_SESSION: FAKE_JWT }));
    const body = await (await PUT(request("PUT"))).json();
    expect(body).toEqual({
      sessionStatus: "SESSION_UPDATED",
      userData: { email: "a@b.co", username: "ann" },
    });
    expect(store.get("AUTH_SESSION")!.value).toBe("new.token.value");
  });
});

describe("DELETE /api/session", () => {
  it("clears the session cookies", async () => {
    const store = useStore(
      new FakeCookieStore({ AUTH_SESSION: FAKE_JWT, API_TOKEN: FAKE_JWT })
    );
    const response = await DELETE(request("DELETE"));
    expect(await response.json()).toEqual({ success: true });
    expect(store.deleted).toEqual(["AUTH_SESSION", "API_TOKEN", "AUTH_STATUS"]);
  });
});
