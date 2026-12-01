// @vitest-environment node
import {
  FORGOT_PASSWORD_MESSAGE,
  INVALID_RESET_LINK_MESSAGE,
} from "@nizar-repo/auth-types/security/passwordReset";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST as forgot } from "./forgot/route";
import { POST as reset } from "./reset/route";

/** A token of the right shape (never a real one). */
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE";
const PASSWORD = "New-pass1!";

/** The auth SDK each route builds: records the options and the calls. */
const auth = vi.hoisted(() => ({
  options: [] as unknown[],
  calls: [] as { method: string; args: unknown }[],
  answer: { kind: "ok" as "ok" | "error" | "down", status: 200, data: {} as unknown, headers: {} as Record<string, string> },
}));
vi.mock("helpers/authApi.server", () => ({
  createAuthApi: (options: unknown) => {
    auth.options.push(options);
    const call = (method: string) => async (args: unknown) => {
      auth.calls.push({ method, args });
      if (auth.answer.kind === "down") throw new Error("connect ECONNREFUSED");
      if (auth.answer.kind === "error")
        throw Object.assign(new Error("refused"), {
          response: { status: auth.answer.status, data: auth.answer.data, headers: auth.answer.headers },
        });
      return auth.answer.data;
    };
    return { forgotPassword: call("forgotPassword"), resetPassword: call("resetPassword") };
  },
}));
// The CSRF check itself is tested in helpers/requestProtection.test.ts.
const csrf = vi.hoisted(() => ({ refusal: null as Response | null, sessions: [] as unknown[] }));
vi.mock("helpers/requestProtection.server", () => ({
  refuseCrossSite: vi.fn(async (_req: Request, options?: unknown) => {
    csrf.sessions.push(options);
    return csrf.refusal;
  }),
}));

beforeEach(() => {
  auth.options = [];
  auth.calls = [];
  auth.answer = { kind: "ok", status: 200, data: {}, headers: {} };
  csrf.refusal = null;
  csrf.sessions = [];
});

const post = (url: string, body: unknown) =>
  new Request(`https://localhost${url}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.9" },
    body: JSON.stringify(body),
  });

describe("POST /api/password/forgot", () => {
  it("checks only the Origin (no session) and passes the email on with the browser's address", async () => {
    auth.answer.data = { message: FORGOT_PASSWORD_MESSAGE };

    const response = await forgot(post("/api/password/forgot", { email: "ann@example.com" }));

    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ message: FORGOT_PASSWORD_MESSAGE });
    expect(csrf.sessions).toEqual([{ session: "ignore" }]);
    expect(auth.calls).toEqual([{ method: "forgotPassword", args: { body: { email: "ann@example.com" } } }]);
    expect(auth.options).toEqual([{ clientAddress: "203.0.113.9" }]);
  });

  it.each([undefined, "", 42, `${"a".repeat(320)}@x.test`])("answers 422 for %j without asking the auth API", async (email) => {
    const response = await forgot(post("/api/password/forgot", { email }));

    expect(response.status).toBe(422);
    expect(auth.calls).toHaveLength(0);
  });

  it("passes the 429 on with Retry-After", async () => {
    auth.answer = {
      kind: "error",
      status: 429,
      data: { message: "Too many attempts. Try again in 60 minutes." },
      headers: { "retry-after": "3600" },
    };

    const response = await forgot(post("/api/password/forgot", { email: "ann@example.com" }));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("3600");
  });

  it("answers 502 when the auth API cannot be reached", async () => {
    auth.answer.kind = "down";

    expect((await forgot(post("/api/password/forgot", { email: "ann@example.com" }))).status).toBe(502);
  });

  it("answers the CSRF refusal and asks nothing", async () => {
    csrf.refusal = new Response(null, { status: 403 });

    expect((await forgot(post("/api/password/forgot", { email: "ann@example.com" }))).status).toBe(403);
    expect(auth.calls).toHaveLength(0);
  });
});

describe("POST /api/password/reset", () => {
  it("checks only the Origin and passes token and password on with the browser's address, setting no cookie", async () => {
    auth.answer.data = { message: "changed" };

    const response = await reset(post("/api/password/reset", { token: TOKEN, password: PASSWORD }));

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(csrf.sessions).toEqual([{ session: "ignore" }]);
    expect(auth.calls).toEqual([{ method: "resetPassword", args: { body: { token: TOKEN, password: PASSWORD } } }]);
    expect(auth.options).toEqual([{ clientAddress: "203.0.113.9" }]);
  });

  it.each([undefined, "short", 42, `${TOKEN}x`])("answers the fixed 400 for the token %j without asking the auth API", async (token) => {
    const response = await reset(post("/api/password/reset", { token, password: PASSWORD }));

    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe(INVALID_RESET_LINK_MESSAGE);
    expect(auth.calls).toHaveLength(0);
  });

  it("answers 422 without a password, without asking the auth API", async () => {
    const response = await reset(post("/api/password/reset", { token: TOKEN }));

    expect(response.status).toBe(422);
    expect(auth.calls).toHaveLength(0);
  });

  it("passes a password rule refusal on, never echoing the password or the token", async () => {
    auth.answer = {
      kind: "error",
      status: 422,
      data: {
        message: "Password must be at least 8 characters long",
        fields: [{ path: "password", msg: "Password must be at least 8 characters long", value: "short1" }],
      },
      headers: {},
    };

    const response = await reset(post("/api/password/reset", { token: TOKEN, password: "short1" }));
    const text = JSON.stringify(await response.json());

    expect(response.status).toBe(422);
    expect(text).toContain("at least 8 characters");
    expect(text).not.toContain("short1");
    expect(text).not.toContain(TOKEN);
  });

  it("passes the fixed 400 and a 429 with Retry-After on", async () => {
    auth.answer = { kind: "error", status: 400, data: { message: INVALID_RESET_LINK_MESSAGE }, headers: {} };
    const invalid = await reset(post("/api/password/reset", { token: TOKEN, password: PASSWORD }));
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).message).toBe(INVALID_RESET_LINK_MESSAGE);

    auth.answer = { kind: "error", status: 429, data: { message: "Too many" }, headers: { "retry-after": "900" } };
    const limited = await reset(post("/api/password/reset", { token: TOKEN, password: PASSWORD }));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBe("900");
  });

  it("answers 502 when the auth API cannot be reached", async () => {
    auth.answer.kind = "down";

    expect((await reset(post("/api/password/reset", { token: TOKEN, password: PASSWORD }))).status).toBe(502);
  });

  it("answers the CSRF refusal and asks nothing", async () => {
    csrf.refusal = new Response(null, { status: 403 });

    expect((await reset(post("/api/password/reset", { token: TOKEN, password: PASSWORD }))).status).toBe(403);
    expect(auth.calls).toHaveLength(0);
  });
});
