// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

const result = vi.hoisted(() => ({ value: "done" as "done" | "signed-out" | "failed" }));
vi.mock("helpers/session-management", () => ({
  signOutEverywhere: vi.fn(async () => result.value),
}));
// The CSRF check itself is tested in helpers/requestProtection.test.ts.
const refusal = vi.hoisted(() => ({ value: null as Response | null }));
vi.mock("helpers/requestProtection.server", () => ({
  refuseCrossSite: vi.fn(async () => refusal.value),
}));

beforeEach(() => {
  refusal.value = null;
});
afterEach(() => {
  result.value = "done";
});

const post = () =>
  POST(new Request("https://localhost/api/session/everywhere", { method: "POST" }));

describe("POST /api/session/everywhere", () => {
  it("answers 200 once every session of the account is ended", async () => {
    const response = await post();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
  });

  it("answers 401 without a session", async () => {
    result.value = "signed-out";
    expect((await post()).status).toBe(401);
  });

  it("answers 502 when the auth API did not do it", async () => {
    result.value = "failed";
    const response = await post();
    expect(response.status).toBe(502);
    expect((await response.json()).message).toMatch(/try again/);
  });

  it("answers the CSRF refusal and ends nothing", async () => {
    refusal.value = new Response(null, { status: 403 });
    const { signOutEverywhere } = await import("helpers/session-management");
    vi.mocked(signOutEverywhere).mockClear();

    expect((await post()).status).toBe(403);
    expect(signOutEverywhere).not.toHaveBeenCalled();
  });
});
