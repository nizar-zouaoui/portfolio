import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fetchProfile } from "./patientClient";
import { browserNavigation, fetchWithSession, renewSessionOnce } from "./sessionFetch";

type Answer = { status: number; body?: unknown };

/** A fake fetch: answers per "METHOD url" in order, and records each call. */
const serve = (answers: Record<string, Answer[]>) => {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? "GET"} ${url}`;
    calls.push(key);
    const queue = answers[key];
    const answer = queue && queue.length > 1 ? queue.shift()! : queue?.[0];
    if (!answer) throw new Error(`unexpected ${key}`);
    return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
      status: answer.status,
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  return calls;
};

const RENEWED = { status: 200, body: { sessionStatus: "SESSION_UPDATED", userData: {} } };
const OVER = { status: 200, body: { sessionStatus: "SESSION_DELETED", userData: null } };

let goTo: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  goTo = vi.spyOn(browserNavigation, "goTo").mockImplementation(() => {});
  window.history.replaceState(null, "", "/appointments?page=2");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("fetchWithSession", () => {
  it("passes any answer but 401 through, without renewing", async () => {
    const calls = serve({ "GET /api/profile": [{ status: 200, body: {} }] });

    expect((await fetchWithSession("/api/profile", { method: "GET" })).status).toBe(200);
    expect(calls).toEqual(["GET /api/profile"]);
  });

  it("on a 401 renews the session once and retries once", async () => {
    const calls = serve({
      "GET /api/profile": [{ status: 401 }, { status: 200, body: { email: "a@b.co" } }],
      "PUT /api/session": [RENEWED],
    });

    const response = await fetchWithSession("/api/profile", { method: "GET" });

    expect(response.status).toBe(200);
    expect(calls).toEqual(["GET /api/profile", "PUT /api/session", "GET /api/profile"]);
    expect(goTo).not.toHaveBeenCalled();
  });

  it("gives up after one retry and sends the visitor to login with the return path", async () => {
    const calls = serve({
      "GET /api/profile": [{ status: 401 }, { status: 401 }],
      "PUT /api/session": [RENEWED],
    });

    const response = await fetchWithSession("/api/profile", { method: "GET" });

    expect(response.status).toBe(401);
    expect(calls).toEqual(["GET /api/profile", "PUT /api/session", "GET /api/profile"]);
    expect(goTo).toHaveBeenCalledExactlyOnceWith("/login?next=%2Fappointments%3Fpage%3D2");
  });

  it.each([
    ["the session is over", OVER],
    ["the renewal failed", { status: 503, body: { sessionStatus: "SESSION_UNAVAILABLE" } }],
  ])("does not retry when %s, and sends the visitor to login", async (_case, renewal) => {
    const calls = serve({ "GET /api/profile": [{ status: 401 }], "PUT /api/session": [renewal] });

    await fetchWithSession("/api/profile", { method: "GET" });

    expect(calls).toEqual(["GET /api/profile", "PUT /api/session"]);
    expect(goTo).toHaveBeenCalledOnce();
  });

  it("renews once for several calls that get a 401 at the same time", async () => {
    const calls = serve({
      "GET /api/profile": [{ status: 401 }, { status: 401 }, { status: 200, body: {} }],
      "PUT /api/session": [RENEWED],
    });

    await Promise.all([
      fetchWithSession("/api/profile", { method: "GET" }),
      fetchWithSession("/api/profile", { method: "GET" }),
    ]);

    expect(calls.filter((call) => call === "PUT /api/session")).toHaveLength(1);
  });

  it("renews again for a later 401 (the shared renewal is not kept)", async () => {
    const calls = serve({ "PUT /api/session": [RENEWED] });

    await renewSessionOnce();
    await renewSessionOnce();

    expect(calls).toEqual(["PUT /api/session", "PUT /api/session"]);
  });
});

describe("the account's calls use it", () => {
  it("fetchProfile renews and retries after a 401", async () => {
    serve({
      "GET /api/profile": [{ status: 401 }, { status: 200, body: { email: "a@b.co", username: "ann" } }],
      "PUT /api/session": [RENEWED],
    });

    const result = await fetchProfile();

    expect(result.ok).toBe(true);
  });
});
