// @vitest-environment node
import ApiSDK from "@nizar-repo/server-sdk";
import { FakeCookieStore } from "testing/cookies";
import { signToken } from "testing/jwt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { cookies } from "next/headers";

import { POST as cancel } from "./[id]/cancel/route";
import { POST as unlink } from "./[id]/unlink/route";
import { GET, POST } from "./route";
import { GET as getProfile, PATCH as patchProfile } from "../profile/route";

vi.mock("server-only", () => ({}));
// The CSRF check is tested in helpers/requestProtection.test.ts, which also
// calls every state-changing handler of every route file from another origin.
vi.mock("helpers/requestProtection.server", () => ({ refuseCrossSite: vi.fn(async () => null) }));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn(async () => new Headers()) }));

type Answer = { status: number; data: unknown } | { fail: { status: number; data: unknown } } | "down";

/** The SDK the routes build per call: records the token and the request, answers in turn. */
const { calls, answers } = vi.hoisted(() => ({
  calls: [] as { token?: string; config: Record<string, unknown> }[],
  answers: [] as unknown[],
}));
vi.mock("sdks", () => ({
  createApi: (token?: string) => ({
    mainApi: {
      baseURL: { hostname: "https://gateway.test/api", force: true },
      api: {
        request: async (config: Record<string, unknown>) => {
          calls.push({ token, config });
          const answer = (answers.length > 1 ? answers.shift() : answers[0]) as Answer;
          if (answer === "down") throw new Error("ECONNREFUSED");
          if ("fail" in answer) throw await apiError(answer.fail.status, answer.fail.data);
          return answer;
        },
      },
    },
  }),
}));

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

const SECRET = "client-test-secret-0123456789abcdef";
const DOCTOR = "65f0000000000000000000d1";
const ACT = "65f0000000000000000000a1";
const AT = "2026-12-01T08:00:00.000Z";
const COMPLETE = {
  _id: "u1",
  email: "ann@example.com",
  username: "ann",
  fullName: "Ann Lee",
  birthDate: "1990-04-17",
  phoneNumber: "+216 71 123 456",
  role: { name: "USER", accessResources: [] },
};

const signedIn = async () => {
  const token = await signToken({ secret: SECRET, payload: { userId: "u1" } });
  vi.mocked(cookies).mockResolvedValue(new FakeCookieStore({ "__Host-AUTH_SESSION": token }) as never);
  return token;
};
const signedOut = () => vi.mocked(cookies).mockResolvedValue(new FakeCookieStore() as never);

const jsonRequest = (url: string, method: string, body?: unknown) =>
  new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body !== undefined && { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });

const appointment = {
  id: "b1",
  startsAt: AT,
  endsAt: "2026-12-01T08:30:00.000Z",
  status: "BOOKED",
  source: "ONLINE",
  doctorId: DOCTOR,
  acts: [{ name: "Check-up", price: 45 }],
  confirmedPrice: 45,
  paymentStatus: "PENDING",
  patientNote: null,
  cancelledBy: null,
  cancelledAt: null,
  canCancel: true,
  cancelUntil: "2026-11-30T08:00:00.000Z",
  timezone: "Africa/Tunis",
  linkedRecord: false,
};

beforeEach(() => {
  process.env.JWT_SECRET_KEY = SECRET;
  calls.length = 0;
  answers.length = 0;
});

afterEach(() => {
  vi.mocked(cookies).mockReset();
});

describe("every route needs the session", () => {
  it("answers 401 without calling any API when signed out", async () => {
    signedOut();

    const answers401 = await Promise.all([
      GET(new Request("https://localhost/api/bookings")),
      POST(jsonRequest("https://localhost/api/bookings", "POST", { doctorId: DOCTOR })),
      cancel(new Request("https://localhost/api/bookings/x/cancel", { method: "POST" }), {
        params: Promise.resolve({ id: ACT }),
      }),
      unlink(new Request("https://localhost/api/bookings/x/unlink", { method: "POST" }), {
        params: Promise.resolve({ id: ACT }),
      }),
      getProfile(new Request("https://localhost/api/profile")),
      patchProfile(jsonRequest("https://localhost/api/profile", "PATCH", {})),
    ]);

    expect(answers401.map((response) => response.status)).toEqual([401, 401, 401, 401, 401, 401]);
    expect(calls).toHaveLength(0);
  });
});

describe("/api/profile", () => {
  it("GET answers only the profile fields, with the session's token", async () => {
    const token = await signedIn();
    answers.push({
      status: 200,
      data: {
        ...COMPLETE,
        practiceId: "p1",
        emailConfirmedAt: "2026-11-30T10:00:00.000Z",
        pendingEmail: "new@example.com",
      },
    });

    const response = await getProfile(new Request("https://localhost/api/profile"));

    expect(await response.json()).toEqual({
      email: "ann@example.com",
      username: "ann",
      emailConfirmed: true,
      pendingEmail: "new@example.com",
      fullName: "Ann Lee",
      birthDate: "1990-04-17",
      phoneNumber: "+216 71 123 456",
    });
    expect(calls[0]).toMatchObject({
      token,
      config: { method: "get", url: "https://gateway.test/api/v1/auth/users/me" },
    });
  });

  it("PATCH sends the three profile fields only, then answers the stored profile", async () => {
    await signedIn();
    answers.push({ status: 200, data: "OK" }, { status: 200, data: COMPLETE });

    const response = await patchProfile(
      jsonRequest("https://localhost/api/profile", "PATCH", {
        fullName: "Ann Lee",
        birthDate: "",
        phoneNumber: "+216 71 123 456",
        email: "evil@example.com",
        username: "root",
        roleId: "god",
        practiceId: "p1",
      })
    );

    expect(response.status).toBe(200);
    expect(calls[0].config).toMatchObject({ method: "patch", url: "https://gateway.test/api/v1/auth/users/me" });
    expect(calls[0].config.data).toEqual({
      fullName: "Ann Lee",
      birthDate: "",
      phoneNumber: "+216 71 123 456",
    });
  });

  it("PATCH passes the API's 422 on", async () => {
    await signedIn();
    const fields = [{ path: "birthDate", msg: "Birth date must be a real date" }];
    answers.push({ fail: { status: 422, data: { message: "Invalid", fields } } });

    const response = await patchProfile(
      jsonRequest("https://localhost/api/profile", "PATCH", { birthDate: "2001-02-29" })
    );

    expect(response.status).toBe(422);
    expect((await response.json()).fields).toEqual(fields);
  });
});

describe("GET /api/bookings", () => {
  it("asks the API for the page, ten at a time, and allow-lists the answer", async () => {
    const token = await signedIn();
    answers.push({
      status: 200,
      data: { items: [{ ...appointment, notes: "secret", practiceId: "p1" }], totalCount: 1, totalPages: 1, currentPage: 2 },
    });

    const response = await GET(new Request("https://localhost/api/bookings?page=2"));
    const body = await response.json();

    expect(calls[0]).toMatchObject({
      token,
      config: {
        method: "get",
        url: "https://gateway.test/api/v1/medical-histories/bookings/mine",
        params: { page: 2, limit: 10 },
      },
    });
    expect(body.items[0]).not.toHaveProperty("notes");
    expect(body.items[0]).not.toHaveProperty("practiceId");
    expect(body.currentPage).toBe(2);
  });

  it("asks for page 1 when the page is not a number", async () => {
    await signedIn();
    answers.push({ status: 200, data: { items: [] } });

    await GET(new Request("https://localhost/api/bookings?page=-3"));

    expect(calls[0].config.params).toEqual({ page: 1, limit: 10 });
  });
});

describe("POST /api/bookings", () => {
  const choice = { doctorId: DOCTOR, actId: ACT, startsAt: AT };

  it("books with the patient details of the account's own profile", async () => {
    const token = await signedIn();
    answers.push({ status: 200, data: COMPLETE }, { status: 201, data: appointment });

    const response = await POST(
      jsonRequest("https://localhost/api/bookings", "POST", {
        ...choice,
        patientNote: "  Tooth ache ",
        patient: { fullName: "Someone Else", birthDate: "2000-01-01", phoneNumber: "000" },
        status: "COMPLETED",
      })
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(appointment);
    expect(calls.map((call) => call.token)).toEqual([token, token]);
    expect(calls[1].config).toMatchObject({
      method: "post",
      url: "https://gateway.test/api/v1/medical-histories/bookings",
    });
    expect(calls[1].config.data).toEqual({
      ...choice,
      patient: { fullName: "Ann Lee", birthDate: "1990-04-17", phoneNumber: "+216 71 123 456" },
      patientNote: "Tooth ache",
    });
  });

  it("answers 409 PROFILE_INCOMPLETE without booking when the profile lacks a field", async () => {
    await signedIn();
    answers.push({ status: 200, data: { ...COMPLETE, phoneNumber: undefined } });

    const response = await POST(jsonRequest("https://localhost/api/bookings", "POST", choice));

    expect(response.status).toBe(409);
    expect((await response.json()).code).toBe("PROFILE_INCOMPLETE");
    expect(calls).toHaveLength(1);
  });

  it("passes the API's 409 on", async () => {
    await signedIn();
    answers.push(
      { status: 200, data: COMPLETE },
      { fail: { status: 409, data: { message: "This time is no longer available" } } }
    );

    const response = await POST(jsonRequest("https://localhost/api/bookings", "POST", choice));

    expect(response.status).toBe(409);
    expect((await response.json()).message).toBe("This time is no longer available");
  });

  it.each([
    ["a malformed doctor", { ...choice, doctorId: "x" }],
    ["a malformed act", { ...choice, actId: "../x" }],
    ["a time with an offset", { ...choice, startsAt: "2026-12-01T09:00:00+01:00" }],
  ])("answers 400 for %s without calling any API", async (_case, body) => {
    await signedIn();

    const response = await POST(jsonRequest("https://localhost/api/bookings", "POST", body));

    expect(response.status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it("answers 400 for a body that is not JSON and 502 when the API is down", async () => {
    await signedIn();
    const bad = await POST(jsonRequest("https://localhost/api/bookings", "POST", "{nope"));
    answers.push("down");
    const down = await POST(jsonRequest("https://localhost/api/bookings", "POST", choice));

    expect([bad.status, down.status]).toEqual([400, 502]);
  });
});

describe("POST /api/bookings/:id/cancel", () => {
  const post = (id: string) =>
    cancel(new Request(`https://localhost/api/bookings/${id}/cancel`, { method: "POST" }), {
      params: Promise.resolve({ id }),
    });

  it("cancels through the API with the session's token", async () => {
    const token = await signedIn();
    answers.push({ status: 200, data: { ...appointment, status: "CANCELLED", cancelledBy: "PATIENT" } });

    const response = await post("65f0000000000000000000b1");

    expect(response.status).toBe(200);
    expect((await response.json()).status).toBe("CANCELLED");
    expect(calls[0]).toMatchObject({
      token,
      config: {
        method: "post",
        url: "https://gateway.test/api/v1/medical-histories/bookings/65f0000000000000000000b1/cancel",
      },
    });
  });

  it("answers 404 for a malformed id without calling the API, and passes a 409 on", async () => {
    await signedIn();
    const malformed = await post("../../users");
    answers.push({ fail: { status: 409, data: { message: "It is too late to cancel online. Please call the practice." } } });
    const late = await post("65f0000000000000000000b1");

    expect(malformed.status).toBe(404);
    expect(late.status).toBe(409);
    expect(calls).toHaveLength(1);
  });
});

describe("POST /api/bookings/:id/unlink", () => {
  const post = (id: string) =>
    unlink(new Request(`https://localhost/api/bookings/${id}/unlink`, { method: "POST" }), {
      params: Promise.resolve({ id }),
    });

  it("removes the connection through the API with the session's token", async () => {
    const token = await signedIn();
    answers.length = 0;
    answers.push({ status: 200, data: { linked: false, extra: "secret" } });

    const response = await post("65f0000000000000000000b1");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ linked: false });
    answers.length = 0;
    answers.push({ status: 200, data: { linked: true } });
    expect(await (await post("65f0000000000000000000b1")).json()).toEqual({ linked: true });
    expect(calls[0]).toMatchObject({
      token,
      config: {
        method: "post",
        url: "https://gateway.test/api/v1/medical-histories/bookings/65f0000000000000000000b1/unlink",
      },
    });
  });

  it("answers 404 for a malformed id without calling the API, and passes a 404 and a failure on", async () => {
    await signedIn();
    const malformed = await post("../../users");
    answers.push({ fail: { status: 404, data: { message: "Appointment not found" } } });
    const notFound = await post("65f0000000000000000000b1");
    answers.length = 0;
    answers.push("down");
    const down = await post("65f0000000000000000000b1");

    expect([malformed.status, notFound.status, down.status]).toEqual([404, 404, 502]);
    expect(calls).toHaveLength(2);
  });
});
