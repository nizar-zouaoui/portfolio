/**
 * POST /emails: only the auth, medical-histories and practices services'
 * tokens queue an email; the data is checked against the template's own
 * schema; the same idempotency key never makes a second email.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import {
  DEFAULT_ROLES_NAMES,
  doctorRole,
  godRole,
  userRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import { SERVICE_ONLY_MESSAGE } from "@nizar-repo/route-protection";
import {
  invalidAuthorizationHeaders,
  payloadForRole,
  tokenForRole,
} from "@nizar-repo/route-protection/testing";
import Emails from "models/emails";
import { PRODUCTION_TEMPLATES } from "templates/production";
import {
  app,
  BASE,
  bearer,
  fakeObjectId,
  request,
  serviceAuth,
  unique,
  useTestDatabase,
  useTestTemplate,
} from "test/helpers";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { EmailWorker } from "worker";
import { setActiveWorker } from "worker/active";

useTestDatabase();
const template = useTestTemplate();
const authOnly = useTestTemplate({ callers: ["auth"] });

const EMAILS = `${BASE}/emails`;

const validBody = (overrides: Record<string, unknown> = {}) => ({
  template: template.name,
  to: { userId: fakeObjectId() },
  data: { name: "Amira", code: "123456" },
  idempotencyKey: `test:${unique()}`,
  ...overrides,
});

/** Queues as the auth service unless `auth` says otherwise (null: no header). */
const queue = (body: unknown, auth: string | null | undefined = serviceAuth("auth")) => {
  const call = request(app).post(EMAILS);
  return (auth ? call.set("Authorization", auth) : call).send(body as object);
};

const fieldPaths = (body: { fields?: { path: string }[] }) =>
  (body.fields ?? []).map((field) => field.path);

afterEach(() => setActiveWorker(undefined));

describe("who may queue", () => {
  it.each(["auth", "medical-histories", "practices"])(
    "the %s service's token queues an email (201)",
    async (service) => {
      const body = validBody();

      const response = await queue(body, serviceAuth(service));

      expect(response.status).toBe(201);
      const stored = await Emails.findOne({ idempotencyKey: body.idempotencyKey }).lean();
      expect(stored).toMatchObject({ requestedBy: service, status: "queued", attempts: 0 });
    }
  );

  it.each([
    ["GOD", godRole],
    ["DOCTOR", doctorRole],
    ["USER", userRole],
  ])("refuses a %s user token with 403 and stores nothing", async (_name, role) => {
    const body = validBody();

    const response = await queue(body, bearer(tokenForRole(role)));

    expect(response.status).toBe(403);
    expect(await Emails.countDocuments({ idempotencyKey: body.idempotencyKey })).toBe(0);
  });

  it("refuses GOD with the service-only message: its wildcard passes the privilege check, not the service check", async () => {
    const response = await queue(validBody(), bearer(tokenForRole(godRole)));

    expect(response.body.message).toBe(SERVICE_ONLY_MESSAGE);
  });

  it("refuses an account whose role holds the privilege, even a role named SERVICE", async () => {
    const response = await queue(
      validBody(),
      bearer(
        tokenForRole({
          name: "SERVICE",
          accessResources: [{ accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL, resource: RESOURCE.EMAILS }],
        })
      )
    );

    expect(response.status).toBe(403);
  });

  it.each(["patients", "notifications", "authx"])(
    "refuses the %s service's token, even with the privilege",
    async (service) => {
      const body = validBody();

      const response = await queue(body, serviceAuth(service));

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(SERVICE_ONLY_MESSAGE);
      expect(await Emails.countDocuments({ idempotencyKey: body.idempotencyKey })).toBe(0);
    }
  );

  it("refuses an allowed service's token without WRITE_ALL on EMAILS", async () => {
    const response = await queue(
      validBody(),
      serviceAuth("auth", [{ accessPrivilege: ACCESS_PRIVILEGE.WRITE, resource: RESOURCE.EMAILS }])
    );

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("Insufficient permissions for this resource");
  });

  it.each(
    invalidAuthorizationHeaders(payloadForRole({ name: DEFAULT_ROLES_NAMES.GOD, accessResources: [] }))
  )("answers 401 to %s", async (_case, header) => {
    const response = await queue(validBody(), header ?? null);

    expect(response.status).toBe(401);
  });

  it("answers 404 JSON for any other route, and has no GET route", async () => {
    const response = await request(app).get(EMAILS).set("Authorization", serviceAuth("auth"));

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Route not found");
  });
});

describe("which service may queue which template", () => {
  it("queues a template for a service it lists", async () => {
    const response = await queue(validBody({ template: authOnly.name }), serviceAuth("auth"));

    expect(response.status).toBe(201);
  });

  it.each(["medical-histories", "practices"] as const)(
    "answers %s exactly as for an unknown template when the template lists only auth, and stores nothing",
    async (service) => {
      const body = validBody({ template: authOnly.name });
      const unknown = await queue(validBody({ template: "no-such-template" }), serviceAuth(service));

      const response = await queue(body, serviceAuth(service));

      expect(response.status).toBe(422);
      expect(response.status).toBe(unknown.status);
      expect(response.body.message).toBe(unknown.body.message);
      expect(response.body.fields.map((field: { path: string; msg: string }) => [field.path, field.msg])).toEqual(
        unknown.body.fields.map((field: { path: string; msg: string }) => [field.path, field.msg])
      );
      expect(await Emails.countDocuments({ idempotencyKey: body.idempotencyKey })).toBe(0);
    }
  );

  it("does not check the data of a template the service may not queue (the answer would tell it more)", async () => {
    const response = await queue(validBody({ template: authOnly.name, data: { nothing: 1 } }), serviceAuth("practices"));

    expect(response.status).toBe(422);
    expect(response.body.fields.map((field: { path: string }) => field.path)).toEqual(["template"]);
  });

  it("is declared by every production template, as the services really queue them", () => {
    const callers = Object.fromEntries(PRODUCTION_TEMPLATES.map((each) => [each.name, [...each.callers]]));

    expect(callers).toEqual({
      "email-confirmation": ["auth"],
      "email-change-confirmation": ["auth"],
      "email-change-requested": ["auth"],
      "password-reset": ["auth"],
      "password-changed": ["auth"],
      "booking-confirmed": ["medical-histories"],
      "booking-received": ["medical-histories"],
      "booking-cancelled": ["medical-histories"],
      "booking-cancelled-by-patient": ["medical-histories"],
      "booking-moved": ["medical-histories"],
      "appointment-reminder": ["medical-histories"],
      "account-linked": ["medical-histories"],
      "doctor-application-approved": ["practices"],
      "doctor-application-refused": ["practices"],
    });
  });
});

describe("validation", () => {
  it.each([
    ["an unknown template", { template: "no-such-template" }, "template"],
    ["a template that is not text", { template: 12 }, "template"],
    ["no template", { template: undefined }, "template"],
    ["a user id that is not an id", { to: { userId: "abc" } }, "to.userId"],
    ["no recipient", { to: undefined }, "to"],
    ["an address given by the caller", { to: { userId: fakeObjectId(), email: "x@example.test" } }, "to"],
    ["data that is not an object", { data: "hello" }, "data"],
    ["data that is a list", { data: ["a"] }, "data"],
    ["an idempotency key with spaces", { idempotencyKey: "a b" }, "idempotencyKey"],
    ["an empty idempotency key", { idempotencyKey: "" }, "idempotencyKey"],
    ["an idempotency key over 200 characters", { idempotencyKey: "k".repeat(201) }, "idempotencyKey"],
    ["a notAfter that is not a date", { notAfter: "tomorrow" }, "notAfter"],
  ])("answers 422 naming the field for %s", async (_case, overrides, path) => {
    const body = validBody(overrides);

    const response = await queue(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(path);
    expect(await Emails.countDocuments({ idempotencyKey: body.idempotencyKey })).toBe(0);
  });

  it.each([
    ["a missing field", { name: "Amira" }, "data.code"],
    ["a field of the wrong type", { name: "Amira", code: 123456 }, "data.code"],
    ["a field that breaks the template's rule", { name: "Amira", code: "12345" }, "data.code"],
    ["a field too long", { name: "x".repeat(101), code: "123456" }, "data.name"],
    ["a field the template does not have", { name: "Amira", code: "123456", link: "https://evil.example" }, "data.link"],
  ])("checks data against the template's own schema: 422 for %s", async (_case, data, path) => {
    const response = await queue(validBody({ data }));

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual([path]);
  });

  it("stores the data as the template's sanitizers left it", async () => {
    const body = validBody({ data: { name: "  Amira  ", code: "654321" } });

    await queue(body);

    const stored = await Emails.findOne({ idempotencyKey: body.idempotencyKey }).lean();
    expect(stored!.data).toEqual({ name: "Amira", code: "654321" });
  });

  it("stores notAfter as a date", async () => {
    const body = validBody({ notAfter: "2030-01-02T03:04:05.000Z" });

    await queue(body);

    const stored = await Emails.findOne({ idempotencyKey: body.idempotencyKey }).lean();
    expect(stored!.notAfter).toEqual(new Date("2030-01-02T03:04:05.000Z"));
  });

  it("answers 400 to malformed JSON and 413 to a body over 32 kB", async () => {
    const malformed = await request(app)
      .post(EMAILS)
      .set("Authorization", serviceAuth("auth"))
      .set("Content-Type", "application/json")
      .send("{");
    const tooLarge = await queue(validBody({ data: { name: "x".repeat(40_000), code: "123456" } }));

    expect(malformed.status).toBe(400);
    expect(tooLarge.status).toBe(413);
  });
});

describe("the answer", () => {
  it("is the queued email without its data", async () => {
    const body = validBody();

    const response = await queue(body);

    expect(response.body).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      template: template.name,
      status: "queued",
      idempotencyKey: body.idempotencyKey,
      createdAt: expect.any(String),
    });
  });
});

describe("idempotency", () => {
  it("answers a repeat from the same service with the existing email (200) and stores nothing new", async () => {
    const body = validBody();

    const first = await queue(body, serviceAuth("practices"));
    const second = await queue(
      { ...body, data: { name: "Someone else", code: "000000" } },
      serviceAuth("practices")
    );

    expect([first.status, second.status]).toEqual([201, 200]);
    expect(second.body.id).toBe(first.body.id);
    const stored = await Emails.find({ idempotencyKey: body.idempotencyKey }).lean();
    expect(stored).toHaveLength(1);
    expect(stored[0].data).toEqual(body.data);
    expect(stored[0].requestedBy).toBe("practices");
  });

  it("makes two emails of the same key from two different services", async () => {
    const body = validBody();

    const fromAuth = await queue(body, serviceAuth("auth"));
    const fromPractices = await queue(
      { ...body, data: { name: "Someone else", code: "000000" } },
      serviceAuth("practices")
    );

    expect([fromAuth.status, fromPractices.status]).toEqual([201, 201]);
    expect(fromPractices.body.id).not.toBe(fromAuth.body.id);
    const stored = await Emails.find({ idempotencyKey: body.idempotencyKey }).sort({ createdAt: 1 }).lean();
    expect(stored.map((email) => [email.requestedBy, email.data])).toEqual([
      ["auth", body.data],
      ["practices", { name: "Someone else", code: "000000" }],
    ]);
  });

  it("never answers one service's repeat with another service's email", async () => {
    const body = validBody();
    const fromAuth = await queue(body, serviceAuth("auth"));
    const fromHistories = await queue(body, serviceAuth("medical-histories"));

    const authAgain = await queue(body, serviceAuth("auth"));
    const historiesAgain = await queue(body, serviceAuth("medical-histories"));

    expect([authAgain.status, historiesAgain.status]).toEqual([200, 200]);
    expect(authAgain.body.id).toBe(fromAuth.body.id);
    expect(historiesAgain.body.id).toBe(fromHistories.body.id);
    expect(await Emails.countDocuments({ idempotencyKey: body.idempotencyKey })).toBe(2);
  });

  it("makes one email of two simultaneous requests with the same key", async () => {
    const body = validBody();

    const responses = await Promise.all([queue(body), queue(body), queue(body)]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 200, 201]);
    expect(new Set(responses.map((response) => response.body.id)).size).toBe(1);
    expect(await Emails.countDocuments({ idempotencyKey: body.idempotencyKey })).toBe(1);
  });
});

/** A worker that only counts its kicks. */
const workerKicking = (kick: EmailWorker["kick"]): EmailWorker => ({
  id: "test",
  start: () => undefined,
  kick,
  stop: async () => undefined,
  runOnce: async () => 0,
});

describe("the worker", () => {
  it("is kicked when an email is queued, so delivery is immediate", async () => {
    const kick = vi.fn();
    setActiveWorker(workerKicking(kick));

    await queue(validBody());

    expect(kick).toHaveBeenCalledTimes(1);
  });

  it("is not kicked by a repeat", async () => {
    const body = validBody();
    await queue(body);
    const kick = vi.fn();
    setActiveWorker(workerKicking(kick));

    await queue(body);

    expect(kick).not.toHaveBeenCalled();
  });
});
