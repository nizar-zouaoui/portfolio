// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

const result = vi.hoisted(() => ({ value: "done" as "done" | "signed-out" | "failed" }));
vi.mock("helpers/session-management", () => ({
  signOutEverywhere: vi.fn(async () => result.value),
}));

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
});
