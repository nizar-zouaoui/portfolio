/**
 * Doctor applications: the applicant's routes (create, mine), the
 * administrators' routes (list, read, reject, approve) and the approval's
 * call to the auth API, faked at the HTTP boundary (test/httpJsonStub).
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import {
  doctorRole,
  godRole,
  userRole,
} from "@nizar-repo/auth-types/enums/defaultRoles";
import { EMAIL_NOT_CONFIRMED_MESSAGE } from "@nizar-repo/auth-types/security/emailConfirmation";
import { DOCTOR_APPLICATION_STATUS } from "@nizar-repo/practices-types";
import { createServiceToken } from "@nizar-repo/route-protection";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import {
  bearer,
  fakeObjectId,
  invalidAuthorizationHeaders,
  payloadForRole,
  tokenForRole,
} from "@nizar-repo/route-protection/testing";
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import DoctorApplications from "models/doctorApplications";
import Practices from "models/practices";
import {
  ALREADY_APPROVED_MESSAGE,
  ALREADY_IN_PRACTICE_MESSAGE,
  ALREADY_PENDING_MESSAGE,
  ONLY_PENDING_CAN_BE_REJECTED_MESSAGE,
  PRACTICE_NOT_CREATED_MESSAGE,
  REJECTED_CANNOT_BE_APPROVED_MESSAGE,
  ROLE_NOT_GRANTED_MESSAGE,
} from "services/doctorApplications";
import {
  app,
  BASE,
  customRoleToken,
  fieldPaths,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { httpStub } from "test/httpJsonStub";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));

useTestDatabase();
beforeEach(() => httpStub.reset());

const APPLICATIONS = `${BASE}/applications`;
const { PENDING, APPROVED, REJECTED } = DOCTOR_APPLICATION_STATUS;

/**
 * An account that may apply: a fixed id and email, in no practice unless
 * given, its address confirmed unless `emailConfirmed` says otherwise.
 */
const applicant = (
  overrides: { practiceId?: string; role?: typeof userRole; emailConfirmed?: boolean | null } = {}
) => {
  const userId = fakeObjectId();
  const email = `dentist-${unique()}@example.test`;
  const confirmed = overrides.emailConfirmed === undefined ? true : overrides.emailConfirmed;
  const auth = bearer(
    tokenForRole(overrides.role ?? userRole, {
      userId,
      email,
      ...(confirmed !== null && { emailConfirmed: confirmed }),
      ...(overrides.practiceId && { practiceId: overrides.practiceId }),
    })
  );
  return { userId, email, auth };
};

/** The seeded administrator, with a fixed id. */
const admin = () => {
  const userId = fakeObjectId();
  return { userId, auth: bearer(tokenForRole(godRole, { userId, practiceId: FIRST_PRACTICE_ID })) };
};

const validBody = (overrides: Record<string, unknown> = {}) => ({
  practiceName: `Smile ${unique()}`,
  address: { street: "1 Rue de Rome", postalCode: "1000", city: "Tunis", country: "Tunisia" },
  phoneNumber: "+216 71 000 000",
  licenceNumber: "TN-12345",
  ...overrides,
});

const apply = (auth: string, body: unknown = validBody()) =>
  request(app).post(APPLICATIONS).set("Authorization", auth).send(body as object);

/** A pending application of a new applicant, created through the route. */
const pendingApplication = async (body = validBody()) => {
  const who = applicant();
  const response = await apply(who.auth, body);
  expect(response.status).toBe(201);
  return { who, application: response.body as { _id: string; practiceName: string } };
};

const approve = (id: string, auth = admin().auth) =>
  request(app).post(`${APPLICATIONS}/${id}/approve`).set("Authorization", auth);

const reject = (id: string, body: unknown = { reason: "Licence not found" }, auth = admin().auth) =>
  request(app)
    .post(`${APPLICATIONS}/${id}/reject`)
    .set("Authorization", auth)
    .send(body as object);

const stored = async (id: string) => (await DoctorApplications.findById(id).lean())!;

describe("access", () => {
  const id = fakeObjectId();
  const routes: ["get" | "post", string, "applicant" | "admin-read" | "admin-write"][] = [
    ["post", "/applications", "applicant"],
    ["get", "/applications/mine", "applicant"],
    ["get", "/applications", "admin-read"],
    ["get", `/applications/${id}`, "admin-read"],
    ["post", `/applications/${id}/approve`, "admin-write"],
    ["post", `/applications/${id}/reject`, "admin-write"],
  ];
  const badHeaders = invalidAuthorizationHeaders(
    payloadForRole({ name: "GOD", accessResources: [] })
  );

  describe.each(routes)("%s %s", (method, path, kind) => {
    it.each(badHeaders)("answers 401 JSON to %s", async (_case, header) => {
      let call = request(app)[method](`${BASE}${path}`);
      if (header) call = call.set("Authorization", header);

      const response = await call;

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ message: expect.any(String), timestamp: expect.any(String) });
    });

    it.each([
      ["GOD", godRole],
      ["DOCTOR", doctorRole],
      ["USER", userRole],
    ])("lets %s through or answers 403", async (roleName, role) => {
      const response = await request(app)
        [method](`${BASE}${path}`)
        .set("Authorization", bearer(tokenForRole(role, { emailConfirmed: true })))
        .send({});

      if (kind === "applicant" || roleName === "GOD") {
        expect([401, 403]).not.toContain(response.status);
      } else {
        expect(response.status).toBe(403);
        expect(response.body.message).toBe("Insufficient permissions for this resource");
      }
    });
  });

  it("lets a custom administrator role with exactly READ_ALL read, but not decide", async () => {
    const { application } = await pendingApplication();
    const reader = customRoleToken([
      { accessPrivilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.DOCTOR_APPLICATIONS },
    ]);

    const list = await request(app).get(APPLICATIONS).set("Authorization", reader);
    const one = await request(app).get(`${APPLICATIONS}/${application._id}`).set("Authorization", reader);
    const decide = await approve(application._id, reader);

    expect([list.status, one.status, decide.status]).toEqual([200, 200, 403]);
  });

  it("lets a custom role with exactly WRITE_ALL decide", async () => {
    const { application } = await pendingApplication();
    const decider = customRoleToken([
      { accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL, resource: RESOURCE.DOCTOR_APPLICATIONS },
    ]);

    const response = await reject(application._id, { reason: "No" }, decider);

    expect(response.status).toBe(200);
  });

  it("refuses an applicant reading its own application by id (403, the privilege check)", async () => {
    const { who, application } = await pendingApplication();

    const response = await request(app)
      .get(`${APPLICATIONS}/${application._id}`)
      .set("Authorization", who.auth);

    expect(response.status).toBe(403);
  });

  it("refuses a service token on the applicant routes", async () => {
    const service = bearer(
      createServiceToken("patients", [
        { accessPrivilege: ACCESS_PRIVILEGE.WRITE, resource: RESOURCE.MEDICAL_HISTORIES },
      ])
    );

    const created = await apply(service);
    const mine = await request(app).get(`${APPLICATIONS}/mine`).set("Authorization", service);

    expect(created.status).toBe(403);
    expect(mine.status).toBe(200);
    expect(mine.body).toEqual([]);
    expect(await DoctorApplications.countDocuments({ userId: "service:patients" })).toBe(0);
  });
});

describe("POST /applications", () => {
  it("creates a PENDING application of the caller, from its token", async () => {
    const who = applicant();
    const body = validBody();

    const response = await apply(who.auth, body);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      _id: expect.stringMatching(/^[0-9a-f]{24}$/),
      userId: who.userId,
      applicantEmail: who.email,
      status: PENDING,
      practiceName: body.practiceName,
      address: body.address,
      phoneNumber: body.phoneNumber,
      licenceNumber: body.licenceNumber,
      roleGranted: false,
      createdAt: expect.any(String),
    });
    expect(response.body).not.toHaveProperty("practiceId");
    expect(response.body).not.toHaveProperty("decidedBy");
    expect(await DoctorApplications.countDocuments({ userId: who.userId })).toBe(1);
  });

  it("trims the text fields and drops empty optional address parts", async () => {
    const who = applicant();

    const response = await apply(
      who.auth,
      validBody({
        practiceName: "  Smile Street  ",
        address: { city: " Sfax ", street: "", country: "  " },
        licenceNumber: "  L-1  ",
        phoneNumber: " 71 000 000 ",
      })
    );

    expect(response.status).toBe(201);
    const saved = await stored(response.body._id);
    expect(saved.practiceName).toBe("Smile Street");
    expect(saved.address).toEqual({ city: "Sfax" });
    expect(saved.licenceNumber).toBe("L-1");
    expect(saved.phoneNumber).toBe("71 000 000");
  });

  it("takes the applicant from the token, never from the body", async () => {
    const who = applicant();
    const someoneElse = fakeObjectId();

    const response = await apply(
      who.auth,
      validBody({
        userId: someoneElse,
        applicantEmail: "forged@example.test",
        status: APPROVED,
        practiceId: FIRST_PRACTICE_ID,
        roleGranted: true,
        decidedBy: someoneElse,
        rejectionReason: "x",
        _id: fakeObjectId(),
      })
    );

    expect(response.status).toBe(201);
    const saved = await stored(response.body._id);
    expect(saved).toMatchObject({
      userId: who.userId,
      applicantEmail: who.email,
      status: PENDING,
      roleGranted: false,
    });
    expect(saved.practiceId).toBeUndefined();
    expect(saved.decidedBy).toBeUndefined();
    expect(saved.rejectionReason).toBeUndefined();
  });

  it("lets a DOCTOR without a practice apply", async () => {
    const response = await apply(applicant({ role: doctorRole }).auth);

    expect(response.status).toBe(201);
  });

  it("refuses a second pending application with 409", async () => {
    const who = applicant();
    await apply(who.auth);

    const response = await apply(who.auth);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(ALREADY_PENDING_MESSAGE);
    expect(await DoctorApplications.countDocuments({ userId: who.userId })).toBe(1);
  });

  it("makes exactly one of two concurrent submits", async () => {
    const who = applicant();

    const responses = await Promise.all([apply(who.auth), apply(who.auth)]);

    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await DoctorApplications.countDocuments({ userId: who.userId })).toBe(1);
  });

  it("refuses an account whose token has a practice with 409", async () => {
    const who = applicant({ practiceId: FIRST_PRACTICE_ID });

    const response = await apply(who.auth);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(ALREADY_IN_PRACTICE_MESSAGE);
    expect(await DoctorApplications.countDocuments({ userId: who.userId })).toBe(0);
  });

  it("refuses an account with an approved application with 409", async () => {
    const { who, application } = await pendingApplication();
    await approve(application._id);

    // Its old token has no practice yet (it was issued before the approval).
    const response = await apply(who.auth);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(ALREADY_APPROVED_MESSAGE);
  });

  it("accepts a new application after a rejection", async () => {
    const { who, application } = await pendingApplication();
    await reject(application._id);

    const response = await apply(who.auth);

    expect(response.status).toBe(201);
    expect(await DoctorApplications.countDocuments({ userId: who.userId })).toBe(2);
  });

  it.each([
    ["practiceName missing", { practiceName: undefined }, "practiceName"],
    ["practiceName empty", { practiceName: "   " }, "practiceName"],
    ["practiceName too long", { practiceName: "x".repeat(101) }, "practiceName"],
    ["practiceName not text", { practiceName: 12 }, "practiceName"],
    ["address missing", { address: undefined }, "address"],
    ["city missing", { address: { street: "1 Rue" } }, "address.city"],
    ["city empty", { address: { city: " " } }, "address.city"],
    ["street too long", { address: { city: "Tunis", street: "x".repeat(201) } }, "address.street"],
    ["postal code not text", { address: { city: "Tunis", postalCode: 1000 } }, "address.postalCode"],
    ["phone missing", { phoneNumber: undefined }, "phoneNumber"],
    ["phone with letters", { phoneNumber: "call me" }, "phoneNumber"],
    ["phone too short", { phoneNumber: "12" }, "phoneNumber"],
    ["licence missing", { licenceNumber: undefined }, "licenceNumber"],
    ["licence empty", { licenceNumber: "  " }, "licenceNumber"],
    ["licence too long", { licenceNumber: "x".repeat(101) }, "licenceNumber"],
  ])("answers 422 when %s", async (_case, overrides, path) => {
    const who = applicant();

    const response = await apply(who.auth, validBody(overrides));

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(path);
    expect(await DoctorApplications.countDocuments({ userId: who.userId })).toBe(0);
  });
});

describe("a confirmed email address (A32)", () => {
  it.each([
    ["false", false],
    ["absent (a token from before email confirmation)", null],
  ] as const)("refuses an application with 403 and the fixed message when the claim is %s, storing nothing", async (_case, claim) => {
    const who = applicant({ emailConfirmed: claim });

    const response = await apply(who.auth, validBody());

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(EMAIL_NOT_CONFIRMED_MESSAGE);
    expect(response.body).not.toHaveProperty("fields");
    expect(await DoctorApplications.countDocuments({ userId: who.userId })).toBe(0);
  });

  it("still lets an unconfirmed account read its own applications", async () => {
    const who = applicant({ emailConfirmed: false });

    const response = await request(app).get(`${APPLICATIONS}/mine`).set("Authorization", who.auth);

    expect(response.status).toBe(200);
  });

  it("accepts the same application once the claim is true", async () => {
    const who = applicant({ emailConfirmed: true });

    expect((await apply(who.auth, validBody())).status).toBe(201);
  });
});

describe("GET /applications/mine", () => {
  it("answers the caller's applications, newest first", async () => {
    const { who, application: first } = await pendingApplication();
    await reject(first._id, { reason: "Unreadable licence" });
    const second = (await apply(who.auth, validBody({ practiceName: "Second try" }))).body;

    const response = await request(app).get(`${APPLICATIONS}/mine`).set("Authorization", who.auth);

    expect(response.status).toBe(200);
    expect(response.body.map((item: { _id: string }) => item._id)).toEqual([second._id, first._id]);
    expect(response.body[1]).toMatchObject({
      status: REJECTED,
      rejectionReason: "Unreadable licence",
    });
  });

  it("never shows another account's applications", async () => {
    await pendingApplication();
    const other = await pendingApplication();
    const outsider = applicant();

    const mine = await request(app).get(`${APPLICATIONS}/mine`).set("Authorization", outsider.auth);
    const theirs = await request(app)
      .get(`${APPLICATIONS}/mine`)
      .set("Authorization", other.who.auth);

    expect(mine.body).toEqual([]);
    expect(theirs.body.map((item: { _id: string }) => item._id)).toEqual([other.application._id]);
  });

  it("ignores a userId in the query", async () => {
    const other = await pendingApplication();
    const outsider = applicant();

    const response = await request(app)
      .get(`${APPLICATIONS}/mine`)
      .query({ userId: other.who.userId })
      .set("Authorization", outsider.auth);

    expect(response.body).toEqual([]);
  });

  it("shows the approval to the applicant: practice and role granted", async () => {
    const { who, application } = await pendingApplication();
    await approve(application._id);

    const response = await request(app).get(`${APPLICATIONS}/mine`).set("Authorization", who.auth);

    expect(response.body[0]).toMatchObject({
      status: APPROVED,
      practiceId: application._id,
      roleGranted: true,
    });
  });
});

describe("GET /applications (administrators)", () => {
  it("lists with the pagination contract", async () => {
    await pendingApplication();
    await pendingApplication();

    const response = await request(app)
      .get(APPLICATIONS)
      .query({ limit: 1 })
      .set("Authorization", admin().auth);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      items: [expect.objectContaining({ status: expect.any(String) })],
      totalCount: expect.any(Number),
      totalPages: expect.any(Number),
      currentPage: 1,
      hasNextPage: true,
      hasPreviousPage: false,
    });
    expect(response.body.totalCount).toBeGreaterThanOrEqual(2);
  });

  it("filters by status", async () => {
    const pending = await pendingApplication();
    const rejected = await pendingApplication();
    await reject(rejected.application._id);

    const onlyPending = await request(app)
      .get(APPLICATIONS)
      .query({ status: PENDING, limit: 100 })
      .set("Authorization", admin().auth);
    const onlyRejected = await request(app)
      .get(APPLICATIONS)
      .query({ status: REJECTED, limit: 100 })
      .set("Authorization", admin().auth);

    const ids = (body: { items: { _id: string; status: string }[] }) =>
      body.items.map((item) => item._id);
    expect(onlyPending.body.items.every((item: { status: string }) => item.status === PENDING)).toBe(true);
    expect(ids(onlyPending.body)).toContain(pending.application._id);
    expect(ids(onlyPending.body)).not.toContain(rejected.application._id);
    expect(ids(onlyRejected.body)).toContain(rejected.application._id);
    expect(ids(onlyRejected.body)).not.toContain(pending.application._id);
  });

  it("searches the practice name and sorts", async () => {
    const name = `Findme ${unique()}`;
    const { application } = await pendingApplication(validBody({ practiceName: name }));

    const response = await request(app)
      .get(APPLICATIONS)
      .query({ keyword: name.toLowerCase(), "sort-field": "practiceName", "sort-direction": "asc" })
      .set("Authorization", admin().auth);

    expect(response.body.items.map((item: { _id: string }) => item._id)).toEqual([application._id]);
  });

  it.each([
    ["status", { status: "pending" }],
    ["status", { status: "ANY" }],
    ["sort-field", { "sort-field": "licenceNumber" }],
    ["limit", { limit: 101 }],
    ["page", { page: 0 }],
  ])("answers 422 naming %s", async (path, query) => {
    const response = await request(app)
      .get(APPLICATIONS)
      .query(query)
      .set("Authorization", admin().auth);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual([path]);
  });
});

describe("GET /applications/:id (administrators)", () => {
  it("answers the application", async () => {
    const { application } = await pendingApplication();

    const response = await request(app)
      .get(`${APPLICATIONS}/${application._id}`)
      .set("Authorization", admin().auth);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ _id: application._id, status: PENDING });
  });

  it("answers 404 for an unknown id and 422 for a malformed one", async () => {
    const missing = await request(app)
      .get(`${APPLICATIONS}/${fakeObjectId()}`)
      .set("Authorization", admin().auth);
    const malformed = await request(app)
      .get(`${APPLICATIONS}/not-an-id`)
      .set("Authorization", admin().auth);

    expect(missing.status).toBe(404);
    expect(missing.body.message).toBe("Application not found");
    expect(malformed.status).toBe(422);
    expect(fieldPaths(malformed.body)).toEqual(["id"]);
  });
});

describe("POST /applications/:id/reject", () => {
  it("rejects a pending application with the reason and the deciding admin", async () => {
    const { application } = await pendingApplication();
    const decider = admin();

    const response = await reject(application._id, { reason: "  Licence expired  " }, decider.auth);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: REJECTED,
      rejectionReason: "Licence expired",
      decidedBy: decider.userId,
      decidedAt: expect.any(String),
      roleGranted: false,
    });
    expect(response.body).not.toHaveProperty("practiceId");
    expect(httpStub.calls).toHaveLength(0);
  });

  it.each([
    ["missing", {}],
    ["empty", { reason: "   " }],
    ["not text", { reason: 3 }],
    ["too long", { reason: "x".repeat(1001) }],
  ])("answers 422 naming reason when it is %s, and changes nothing", async (_case, body) => {
    const { application } = await pendingApplication();

    const response = await reject(application._id, body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["reason"]);
    expect((await stored(application._id)).status).toBe(PENDING);
  });

  it("refuses an approved application with 409", async () => {
    const { application } = await pendingApplication();
    await approve(application._id);

    const response = await reject(application._id);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(ONLY_PENDING_CAN_BE_REJECTED_MESSAGE);
    expect((await stored(application._id)).status).toBe(APPROVED);
  });

  it("refuses an already rejected application with 409 and keeps the first reason", async () => {
    const { application } = await pendingApplication();
    await reject(application._id, { reason: "First" });

    const response = await reject(application._id, { reason: "Second" });

    expect(response.status).toBe(409);
    expect((await stored(application._id)).rejectionReason).toBe("First");
  });

  it("answers 404 for an unknown application", async () => {
    const response = await reject(fakeObjectId());

    expect(response.status).toBe(404);
  });
});

describe("POST /applications/:id/approve", () => {
  it("creates the practice from the application, approves it and grants the role", async () => {
    const body = validBody();
    const { who, application } = await pendingApplication(body);
    const decider = admin();

    const response = await approve(application._id, decider.auth);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      _id: application._id,
      status: APPROVED,
      practiceId: application._id,
      decidedBy: decider.userId,
      decidedAt: expect.any(String),
      roleGranted: true,
    });
    const practice = await Practices.findById(application._id).lean();
    expect(practice).toMatchObject({
      name: body.practiceName,
      address: body.address,
      phoneNumber: body.phoneNumber,
      status: "ACTIVE",
      slug: expect.stringMatching(/^smile-/),
    });
    expect(httpStub.calls).toHaveLength(1);
    expect(httpStub.calls[0].url).toMatch(
      new RegExp(`/api/v1/auth/users/${who.userId}/practice-membership$`)
    );
    expect(httpStub.calls[0].body).toEqual({ practiceId: application._id });
  });

  it("calls the auth API with a 60-second token of the practices service, minted for the call", async () => {
    const { application } = await pendingApplication();

    await approve(application._id);

    const payload = validateTokenSecure(httpStub.calls[0].options.headers!.Authorization) as ReturnType<
      typeof validateTokenSecure
    > & { exp: number; iat: number };
    expect(payload.userId).toBe("service:practices");
    expect(payload.role.accessResources).toEqual([
      { accessPrivilege: "WRITE_ALL", resource: "PRACTICE_MEMBERSHIPS" },
    ]);
    expect(payload.exp - payload.iat).toBe(60);
  });

  it("does nothing again for a fully approved application", async () => {
    const { application } = await pendingApplication();
    const first = await approve(application._id);

    const second = await approve(application._id);

    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(httpStub.calls).toHaveLength(1);
    expect(await Practices.countDocuments({ _id: application._id })).toBe(1);
  });

  it("creates exactly one practice for concurrent approvals", async () => {
    const { application } = await pendingApplication();
    const practicesBefore = await Practices.countDocuments();

    const responses = await Promise.all([
      approve(application._id),
      approve(application._id),
      approve(application._id),
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
    expect(await Practices.countDocuments()).toBe(practicesBefore + 1);
    const saved = await stored(application._id);
    expect(saved).toMatchObject({ status: APPROVED, roleGranted: true, practiceId: application._id });
  });

  it("keeps the application approved with the role not granted when the auth API fails, and retries only the grant", async () => {
    const { application } = await pendingApplication();
    const decider = admin();
    httpStub.failWith = new Error("No answer from https://localhost:3000 within 10000 ms");
    const practicesBefore = await Practices.countDocuments();

    const failed = await approve(application._id, decider.auth);

    expect(failed.status).toBe(502);
    expect(failed.body.message).toBe(ROLE_NOT_GRANTED_MESSAGE);
    const afterFailure = await stored(application._id);
    expect(afterFailure).toMatchObject({
      status: APPROVED,
      roleGranted: false,
      practiceId: application._id,
      decidedBy: decider.userId,
    });
    expect(await Practices.countDocuments()).toBe(practicesBefore + 1);

    httpStub.failWith = undefined;
    const retried = await approve(application._id);

    expect(retried.status).toBe(200);
    expect(retried.body).toMatchObject({ status: APPROVED, roleGranted: true });
    // The decision itself is not taken again.
    expect(retried.body.decidedBy).toBe(decider.userId);
    expect(new Date(retried.body.decidedAt)).toEqual(afterFailure.decidedAt);
    expect(await Practices.countDocuments()).toBe(practicesBefore + 1);
    expect(httpStub.calls).toHaveLength(2);
    expect(httpStub.calls.map((call) => call.body)).toEqual([
      { practiceId: application._id },
      { practiceId: application._id },
    ]);
  });

  it("treats a refusal of the auth API (409) like a failed grant", async () => {
    const { application } = await pendingApplication();
    httpStub.answer = { status: 409, body: { message: "The account already belongs to another practice" } };

    const response = await approve(application._id);

    expect(response.status).toBe(502);
    expect((await stored(application._id)).roleGranted).toBe(false);
  });

  it("creates the practice on retry if it is missing, with the same id", async () => {
    const { application } = await pendingApplication();
    httpStub.failWith = new Error("down");
    await approve(application._id);
    await Practices.deleteOne({ _id: application._id });
    httpStub.failWith = undefined;

    const response = await approve(application._id);

    expect(response.status).toBe(200);
    expect(await Practices.exists({ _id: application._id })).toBeTruthy();
  });

  it("answers 503 and stays approved when the practice cannot be created", async () => {
    const { application } = await pendingApplication();
    const spy = vi
      .spyOn(Practices, "create")
      .mockRejectedValueOnce(new Error("database unavailable") as never);

    const response = await approve(application._id);
    spy.mockRestore();

    expect(response.status).toBe(503);
    expect(response.body.message).toBe(PRACTICE_NOT_CREATED_MESSAGE);
    expect(await stored(application._id)).toMatchObject({ status: APPROVED, roleGranted: false });
    expect(httpStub.calls).toHaveLength(0);

    const retried = await approve(application._id);
    expect(retried.status).toBe(200);
    expect(await Practices.countDocuments({ _id: application._id })).toBe(1);
  });

  it("refuses a rejected application with 409 and creates nothing", async () => {
    const { application } = await pendingApplication();
    await reject(application._id);
    const practicesBefore = await Practices.countDocuments();

    const response = await approve(application._id);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(REJECTED_CANNOT_BE_APPROVED_MESSAGE);
    expect(await Practices.countDocuments()).toBe(practicesBefore);
    expect(httpStub.calls).toHaveLength(0);
    expect((await stored(application._id)).status).toBe(REJECTED);
  });

  it("lets only one of a concurrent approve and reject win, never both", async () => {
    const { application } = await pendingApplication();
    const practicesBefore = await Practices.countDocuments();

    const [approved, rejected] = await Promise.all([
      approve(application._id),
      reject(application._id),
    ]);

    const saved = await stored(application._id);
    if (saved.status === APPROVED) {
      expect(approved.status).toBe(200);
      expect(rejected.status).toBe(409);
      expect(await Practices.countDocuments()).toBe(practicesBefore + 1);
    } else {
      expect(saved.status).toBe(REJECTED);
      expect(rejected.status).toBe(200);
      expect(approved.status).toBe(409);
      expect(await Practices.countDocuments()).toBe(practicesBefore);
    }
  });

  it("answers 404 for an unknown application and 422 for a malformed id", async () => {
    const missing = await approve(fakeObjectId());
    const malformed = await approve("nope");

    expect(missing.status).toBe(404);
    expect(malformed.status).toBe(422);
    expect(httpStub.calls).toHaveLength(0);
  });

  it("gives two approved practices with the same name different slugs", async () => {
    const name = `Twin ${unique()}`;
    const first = await pendingApplication(validBody({ practiceName: name }));
    const second = await pendingApplication(validBody({ practiceName: name }));

    await approve(first.application._id);
    await approve(second.application._id);

    const slugs = (await Practices.find({ name }).lean()).map((practice) => practice.slug).sort();
    expect(slugs).toHaveLength(2);
    expect(new Set(slugs).size).toBe(2);
  });
});
