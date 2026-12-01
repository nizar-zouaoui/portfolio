// @vitest-environment node
import { INVALID_EMAIL_LINK_MESSAGE } from "@nizar-repo/auth-types/security/emailConfirmation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST as confirm } from "./confirm/route";
import { POST as resend } from "./resend/route";
import { DELETE as cancelChange, POST as requestChange } from "../profile/email/route";

/** A token of the right shape (never a real one). */
const TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_AbCdE";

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
    return {
      confirmEmail: call("confirmEmail"),
      resendEmailLink: call("resendEmailLink"),
      editMe: call("editMe"),
      cancelPendingEmail: call("cancelPendingEmail"),
    };
  },
}));
const session = vi.hoisted(() => ({ token: "access-token" as string | null }));
vi.mock("helpers/applications.server", () => ({ sessionToken: vi.fn(async () => session.token) }));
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
  session.token = "access-token";
  csrf.refusal = null;
  csrf.sessions = [];
});

const post = (url: string, body: unknown, method = "POST") =>
  new Request(`https://localhost${url}`, {
    method,
    headers: { "Content-Type": "application/json", "X-Forwarded-For": "203.0.113.9" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe("POST /api/email/confirm", () => {
  it("checks only the Origin (no session needed) and passes the token on with the browser's address", async () => {
    auth.answer.data = { purpose: "email-confirmation" };

    const response = await confirm(post("/api/email/confirm", { token: TOKEN }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ purpose: "email-confirmation" });
    expect(csrf.sessions).toEqual([{ session: "ignore" }]);
    expect(auth.calls).toEqual([{ method: "confirmEmail", args: { body: { token: TOKEN } } }]);
    expect(auth.options).toEqual([{ clientAddress: "203.0.113.9" }]);
  });

  it.each([undefined, "short", 42, `${TOKEN}x`])("answers the fixed 400 for %j without asking the auth API", async (token) => {
    const response = await confirm(post("/api/email/confirm", { token }));

    expect(response.status).toBe(400);
    expect((await response.json()).message).toBe(INVALID_EMAIL_LINK_MESSAGE);
    expect(auth.calls).toHaveLength(0);
  });

  it("passes the auth API's refusal on, with Retry-After, and never the token", async () => {
    auth.answer = {
      kind: "error",
      status: 429,
      data: { message: "Too many attempts. Try again in 15 minutes.", fields: [{ path: "token", msg: "x", value: TOKEN }] },
      headers: { "retry-after": "900" },
    };

    const response = await confirm(post("/api/email/confirm", { token: TOKEN }));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("900");
    expect(JSON.stringify(await response.json())).not.toContain(TOKEN);
  });

  it("answers 502 when the auth API cannot be reached", async () => {
    auth.answer.kind = "down";

    expect((await confirm(post("/api/email/confirm", { token: TOKEN }))).status).toBe(502);
  });

  it("answers the CSRF refusal and asks nothing", async () => {
    csrf.refusal = new Response(null, { status: 403 });

    expect((await confirm(post("/api/email/confirm", { token: TOKEN }))).status).toBe(403);
    expect(auth.calls).toHaveLength(0);
  });
});

describe("POST /api/email/resend", () => {
  it("needs a session (401) and checks its CSRF token", async () => {
    session.token = null;

    expect((await resend(post("/api/email/resend", {}))).status).toBe(401);
    expect(csrf.sessions).toEqual([undefined]);
    expect(auth.calls).toHaveLength(0);
  });

  it("asks the auth API with the session's token and the browser's address, and answers 202", async () => {
    auth.answer.data = { message: "If there is an address to confirm, a new link is on its way." };

    const response = await resend(post("/api/email/resend", { purpose: "email-change" }));

    expect(response.status).toBe(202);
    expect(auth.calls).toEqual([{ method: "resendEmailLink", args: { body: { purpose: "email-change" } } }]);
    expect(auth.options).toEqual([{ accessToken: "access-token", clientAddress: "203.0.113.9" }]);
  });

  it("sends the address's link for any other purpose", async () => {
    await resend(post("/api/email/resend", { purpose: "password-reset" }));

    expect(auth.calls[0].args).toEqual({ body: { purpose: "email-confirmation" } });
  });
});

describe("/api/profile/email", () => {
  it("POST sends the new address and the current password only", async () => {
    auth.answer.data = "OK";

    const response = await requestChange(
      post("/api/profile/email", { email: "new@example.com", currentPassword: "pw", role: "GOD" })
    );

    expect(response.status).toBe(200);
    expect(auth.calls).toEqual([
      { method: "editMe", args: { body: { email: "new@example.com", currentPassword: "pw" } } },
    ]);
    expect(auth.options).toEqual([{ accessToken: "access-token", clientAddress: "203.0.113.9" }]);
  });

  it("POST needs both fields", async () => {
    expect((await requestChange(post("/api/profile/email", { email: "new@example.com" }))).status).toBe(400);
    expect(auth.calls).toHaveLength(0);
  });

  it("POST passes a wrong password on as 403, without echoing anything sent", async () => {
    auth.answer = { kind: "error", status: 403, data: { message: "The current password is not correct" }, headers: {} };

    const response = await requestChange(
      post("/api/profile/email", { email: "new@example.com", currentPassword: "secret-guess" })
    );

    expect(response.status).toBe(403);
    expect(JSON.stringify(await response.json())).not.toContain("secret-guess");
  });

  it("DELETE cancels the pending change", async () => {
    auth.answer.data = "OK";

    const response = await cancelChange(post("/api/profile/email", undefined, "DELETE"));

    expect(response.status).toBe(200);
    expect(auth.calls).toEqual([{ method: "cancelPendingEmail", args: undefined }]);
  });

  it("answers 401 without a session", async () => {
    session.token = null;

    expect((await requestChange(post("/api/profile/email", { email: "a@b.co", currentPassword: "x" }))).status).toBe(401);
    expect((await cancelChange(post("/api/profile/email", undefined, "DELETE"))).status).toBe(401);
  });
});
