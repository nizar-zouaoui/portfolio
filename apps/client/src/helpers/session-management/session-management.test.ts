// @vitest-environment node
import { FakeCookieStore } from "testing/cookies";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookies } from "next/headers";

import {
  createSession,
  deleteSession,
  parseLifetimeDays,
  updateSession,
} from ".";
import { SESSION_STATUS } from "./SessionTypes";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@nizar-repo/auth-sdk", () => ({
  // Answers with the bearer token it was given, after a pause, so two calls
  // running at the same time would show a token that leaked between them.
  AuthSDK: class {
    constructor(private api: { api: { defaults: { headers: { common: Record<string, string> } } } }) {}
    async refreshAccessToken() {
      const bearer = this.api.api.defaults.headers.common.Authorization;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (bearer === "Bearer expired") throw new Error("expired");
      return {
        accessToken: `refreshed-from-${bearer?.replace("Bearer ", "")}`,
        email: "doctor@example.com",
        username: "doctor",
      };
    }
  },
}));

const useStore = (store: FakeCookieStore) =>
  vi.mocked(cookies).mockResolvedValue(store as never);

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2030-01-01T00:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  delete process.env.NEXT_PUBLIC_JWT_EXPIRES_IN;
});

afterEach(() => {
  vi.useRealTimers();
  vi.mocked(cookies).mockReset();
});

describe("parseLifetimeDays", () => {
  it.each([undefined, "", "abc", "0", "-1", "NaN", "Infinity"])(
    "falls back to one day for %j",
    (value) => {
      expect(parseLifetimeDays(value)).toBe(1);
    }
  );

  it("uses a positive number of days", () => {
    expect(parseLifetimeDays("14")).toBe(14);
    expect(parseLifetimeDays("0.5")).toBe(0.5);
  });
});

describe("createSession", () => {
  it("sets the three session cookies", async () => {
    const store = new FakeCookieStore();
    useStore(store);
    await createSession("tok");
    expect(store.sets.map((c) => c.name)).toEqual([
      "AUTH_SESSION",
      "API_TOKEN",
      "AUTH_STATUS",
    ]);
  });

  it("keeps the session token httpOnly and secure", async () => {
    const store = new FakeCookieStore();
    useStore(store);
    await createSession("tok");
    const session = store.setCall("AUTH_SESSION")!;
    expect(session.value).toBe("tok");
    expect(session.options).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  });

  it("leaves the API token and the status readable by the page", async () => {
    const store = new FakeCookieStore();
    useStore(store);
    await createSession("tok");
    expect(store.setCall("API_TOKEN")!.options.httpOnly).toBe(false);
    expect(store.setCall("AUTH_STATUS")!.options.httpOnly).toBe(false);
    expect(store.setCall("AUTH_STATUS")!.value).toBe("authenticated");
  });

  it("expires the session after one day when no lifetime is set", async () => {
    const store = new FakeCookieStore();
    useStore(store);
    await createSession("tok");
    expect(store.setCall("AUTH_SESSION")!.options.expires!.getTime()).toBe(
      NOW.getTime() + DAY
    );
  });

  it("expires the API token after 30 minutes", async () => {
    const store = new FakeCookieStore();
    useStore(store);
    await createSession("tok");
    expect(store.setCall("API_TOKEN")!.options.expires!.getTime()).toBe(
      NOW.getTime() + 30 * 60 * 1000
    );
  });

  it("uses the configured lifetime in days", async () => {
    process.env.NEXT_PUBLIC_JWT_EXPIRES_IN = "7";
    const store = new FakeCookieStore();
    useStore(store);
    await createSession("tok");
    expect(store.setCall("AUTH_SESSION")!.options.expires!.getTime()).toBe(
      NOW.getTime() + 7 * DAY
    );
  });

  it.each(["abc", "", "-2", "0"])(
    "never sets an invalid expiry date when the lifetime is %j",
    async (value) => {
      process.env.NEXT_PUBLIC_JWT_EXPIRES_IN = value;
      const store = new FakeCookieStore();
      useStore(store);
      await createSession("tok");
      for (const call of store.sets) {
        expect(Number.isNaN(call.options.expires!.getTime())).toBe(false);
      }
      expect(store.setCall("AUTH_SESSION")!.options.expires!.getTime()).toBe(
        NOW.getTime() + DAY
      );
    }
  );
});

describe("updateSession", () => {
  it("returns null without a session cookie", async () => {
    useStore(new FakeCookieStore());
    await expect(updateSession()).resolves.toBeNull();
  });

  it("replaces the cookies with the refreshed token", async () => {
    const store = new FakeCookieStore({ AUTH_SESSION: "old" });
    useStore(store);
    const result = await updateSession();
    expect(result).toEqual({
      sessionStatus: SESSION_STATUS.SESSION_UPDATED,
      userData: { email: "doctor@example.com", username: "doctor" },
    });
    expect(store.get("AUTH_SESSION")!.value).toBe("refreshed-from-old");
    expect(store.get("API_TOKEN")!.value).toBe("refreshed-from-old");
  });

  it("sets valid expiry dates on the refreshed cookies", async () => {
    process.env.NEXT_PUBLIC_JWT_EXPIRES_IN = "abc";
    const store = new FakeCookieStore({ AUTH_SESSION: "old" });
    useStore(store);
    await updateSession();
    for (const call of store.sets) {
      expect(Number.isNaN(call.options.expires!.getTime())).toBe(false);
    }
  });

  it("deletes the session when the token cannot be refreshed", async () => {
    const store = new FakeCookieStore({ AUTH_SESSION: "expired" });
    useStore(store);
    const result = await updateSession();
    expect(result).toEqual({
      sessionStatus: SESSION_STATUS.SESSION_DELETED,
      userData: null,
    });
    expect(store.deleted).toEqual(["AUTH_SESSION", "API_TOKEN", "AUTH_STATUS"]);
  });

  it("refreshes with the token of its own request when two run at the same time", async () => {
    const first = new FakeCookieStore({ AUTH_SESSION: "token-of-ann" });
    const second = new FakeCookieStore({ AUTH_SESSION: "token-of-bob" });
    vi.mocked(cookies)
      .mockResolvedValueOnce(first as never)
      .mockResolvedValueOnce(second as never);

    await Promise.all([updateSession(), updateSession()]);

    expect(first.get("AUTH_SESSION")!.value).toBe("refreshed-from-token-of-ann");
    expect(second.get("AUTH_SESSION")!.value).toBe("refreshed-from-token-of-bob");
  });
});

describe("deleteSession", () => {
  it("clears the three session cookies", async () => {
    const store = new FakeCookieStore({
      AUTH_SESSION: "a",
      API_TOKEN: "b",
      AUTH_STATUS: "authenticated",
    });
    useStore(store);
    await deleteSession();
    expect(store.deleted).toEqual(["AUTH_SESSION", "API_TOKEN", "AUTH_STATUS"]);
    expect(store.get("AUTH_SESSION")).toBeUndefined();
  });
});
