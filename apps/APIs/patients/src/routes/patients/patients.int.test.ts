import { SERVICE_ROLE_NAME } from "@nizar-repo/route-protection";
import { validateTokenSecure } from "@nizar-repo/route-protection/secureJWT";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import Patients from "models/patients";
import {
  app,
  as,
  BASE,
  createPatient,
  fieldPaths,
  newPatient,
  phoneNumber,
  PRACTICE_A,
  request,
  sdkStub,
  unique,
  uniqueLetters,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it, onTestFinished, vi } from "vitest";

useTestDatabase();

const PATIENTS = `${BASE}/patients`;

const list = (query: Record<string, unknown> = {}) =>
  request(app).get(PATIENTS).query(query).set("Authorization", as.DOCTOR());

describe("POST /patients", () => {
  it("creates the patient with a new medical history", async () => {
    const body = newPatient();

    const response = await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR())
      .send(body);

    expect(response.status).toBe(201);
    const patient = await Patients.findOne({ fullName: body.fullName }).lean();
    expect(patient).toMatchObject({
      phoneNumber: body.phoneNumber,
      email: body.email,
      practiceId: PRACTICE_A,
      medicalHistoryId: expect.stringMatching(/^[0-9a-f]{24}$/),
    });
    expect(sdkStub.calls).toEqual([
      expect.objectContaining({
        method: "addMedicalHistoryData",
        body: {},
      }),
    ]);
  });

  it("calls the medical-histories service with a short-lived service token", async () => {
    await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR())
      .send(newPatient());

    const payload = validateTokenSecure(sdkStub.calls[0].authorization);
    expect(payload).toMatchObject({
      userId: "service:patients",
      // The caller's practice, so the history is created in it.
      practiceId: PRACTICE_A,
      role: {
        name: SERVICE_ROLE_NAME,
        accessResources: [
          { accessPrivilege: "WRITE", resource: "MEDICAL_HISTORIES" },
        ],
      },
    });
    const lifetime = (payload as unknown as { exp: number; iat: number });
    expect(lifetime.exp - lifetime.iat).toBe(60);
  });

  it("mints a new service token for every call, at the time of the call", async () => {
    // Only Date is faked (no timers), so nothing here waits on the clock.
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const start = new Date("2026-12-01T08:00:00.000Z");
    vi.setSystemTime(start);
    await request(app).post(PATIENTS).set("Authorization", as.DOCTOR()).send(newPatient());
    vi.setSystemTime(new Date(start.getTime() + 25 * 60 * 60 * 1000));
    await request(app).post(PATIENTS).set("Authorization", as.DOCTOR()).send(newPatient());

    const [first, second] = sdkStub.calls.map((call) => call.authorization);
    expect(first).not.toBe(second);
    // The second call, 25 hours later, still gets a token valid right now.
    const secondPayload = validateTokenSecure(second) as unknown as { iat: number };
    expect(secondPayload.iat).toBe(start.getTime() / 1000 + 25 * 60 * 60);
  });

  it("answers 502 and creates nothing when the medical history cannot be created", async () => {
    sdkStub.failWith = new Error("connect ECONNREFUSED");
    const body = newPatient();

    const response = await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR())
      .send(body);

    expect(response.status).toBe(502);
    expect(response.body.message).toBe("Could not create the medical history");
    expect(await Patients.exists({ fullName: body.fullName })).toBeNull();
  });

  it("ignores fields the route does not allow", async () => {
    const body = { ...newPatient(), medicalHistoryId: "chosen-by-client", _id: fakeObjectId() };

    await request(app).post(PATIENTS).set("Authorization", as.DOCTOR()).send(body);

    const patient = await Patients.findOne({ fullName: body.fullName }).lean();
    expect(patient!.medicalHistoryId).not.toBe("chosen-by-client");
    expect(patient!._id.toString()).not.toBe(body._id);
  });

  it("creates a patient without an email", async () => {
    const response = await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR())
      .send(newPatient({ email: undefined }));

    expect(response.status).toBe(201);
  });

  it("treats an empty email as no email", async () => {
    const response = await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR())
      .send(newPatient({ email: "" }));

    expect(response.status).toBe(201);
  });

  it.each([
    "Zoé Ben Salah",
    "محمد الطرابلسي",
    "Ørjan O'Neil-Smith",
    "Νίκος Παπαδόπουλος",
    "Nguyễn Thị Minh",
  ])("accepts the full name %s", async (fullName) => {
    const response = await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR())
      .send(newPatient({ fullName: `${fullName} ${uniqueLetters()}` }));

    expect(response.status).toBe(201);
  });

  it.each(["Robert'); DROP", "John3", "<script>", "---", "   "])(
    "rejects the full name %j",
    async (fullName) => {
      const response = await request(app)
        .post(PATIENTS)
        .set("Authorization", as.DOCTOR())
        .send(newPatient({ fullName }));

      expect(response.status).toBe(422);
      expect(fieldPaths(response.body)).toContain("fullName");
    }
  );

  it.each(["22123456", "98765432", "55123456"])(
    "accepts the Tunisian number %s",
    async (number) => {
      const response = await request(app)
        .post(PATIENTS)
        .set("Authorization", as.DOCTOR())
        .send(newPatient({ phoneNumber: number }));

      expect(response.status).toBe(201);
    }
  );

  it.each([
    ["a French number", "612345678"],
    ["too short", "2212345"],
    ["letters", "abcdefgh"],
    ["a number type", 22123456],
  ])("rejects a phone number that is %s", async (_case, number) => {
    const response = await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR())
      .send(newPatient({ phoneNumber: number }));

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain("phoneNumber");
  });

  it.each([
    ["fullName is missing", { fullName: undefined }, "fullName"],
    ["phoneNumber is missing", { phoneNumber: undefined }, "phoneNumber"],
    ["birthDate is missing", { birthDate: undefined }, "birthDate"],
    ["birthDate is not a date", { birthDate: "someday" }, "birthDate"],
    ["email is invalid", { email: "nope" }, "email"],
    ["email is an array", { email: ["a@b.co"] }, "email"],
  ])("answers 422 naming the field when %s", async (_case, change, field) => {
    const response = await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR())
      .send(newPatient(change));

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });

  it("answers 400 for the same name, birth date and phone twice", async () => {
    const body = newPatient();
    await request(app).post(PATIENTS).set("Authorization", as.DOCTOR()).send(body);

    const response = await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR())
      .send(body);

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body).sort()).toEqual(
      ["birthDate", "fullName", "phoneNumber"]
    );
  });
});

describe("POST /patients/bulk", () => {
  const BULK = `${PATIENTS}/bulk`;

  it("inserts every patient, each with its own medical history", async () => {
    const body = [newPatient(), newPatient({ email: undefined })];

    const response = await request(app)
      .post(BULK)
      .set("Authorization", as.DOCTOR())
      .send(body);

    expect(response.status).toBe(201);
    const saved = await Patients.find({
      fullName: { $in: body.map((patient) => patient.fullName) },
    }).lean();
    expect(saved).toHaveLength(2);
    expect(new Set(saved.map((patient) => patient.medicalHistoryId)).size).toBe(2);
    expect(sdkStub.calls).toHaveLength(2);
  });

  it("answers 422 naming the element and field that is wrong", async () => {
    const response = await request(app)
      .post(BULK)
      .set("Authorization", as.DOCTOR())
      .send([newPatient(), newPatient({ phoneNumber: "1" })]);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["[1].phoneNumber"]);
  });

  it.each([
    ["an object", { data: [] }],
    ["an empty array", []],
    ["more than 100 patients", Array.from({ length: 101 }, () => newPatient())],
  ])("answers 422 when the body is %s", async (_case, body) => {
    const response = await request(app)
      .post(BULK)
      .set("Authorization", as.DOCTOR())
      .send(body);

    expect(response.status).toBe(422);
  });

  it("answers 400 when a patient already exists", async () => {
    const existing = await createPatient();

    const response = await request(app)
      .post(BULK)
      .set("Authorization", as.DOCTOR())
      .send([
        newPatient({
          fullName: existing.fullName,
          phoneNumber: existing.phoneNumber,
          birthDate: existing.birthDate.toISOString(),
        }),
      ]);

    expect(response.status).toBe(400);
  });
});

describe("GET /patients", () => {
  it("answers a page of patients with the counts", async () => {
    const tag = `Tag ${uniqueLetters()}`;
    for (let i = 0; i < 3; i++) await createPatient({ fullName: `${tag} ${"abc"[i]}` });

    const response = await list({ keyword: tag, limit: 2 });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      totalCount: 3,
      totalPages: 2,
      currentPage: 1,
      hasNextPage: true,
      hasPreviousPage: false,
    });
    expect(response.body.items).toHaveLength(2);
  });

  it("answers the second page", async () => {
    const tag = `Tag ${uniqueLetters()}`;
    for (let i = 0; i < 3; i++) await createPatient({ fullName: `${tag} ${"abc"[i]}` });

    const response = await list({ keyword: tag, limit: 2, page: 2 });

    expect(response.body).toMatchObject({
      totalCount: 3,
      currentPage: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });
    expect(response.body.items).toHaveLength(1);
  });

  it("answers zeros, not nulls, when nothing matches", async () => {
    const response = await list({ keyword: `nothing-${unique()}` });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      items: [],
      totalCount: 0,
      totalPages: 0,
      currentPage: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
  });

  it("searches the keyword as literal text, not as a regular expression", async () => {
    const tag = `Lit ${uniqueLetters()}`;
    await createPatient({ fullName: `${tag} One` });

    const literal = await list({ keyword: ".*" });
    const anything = await list({ keyword: `${tag}` });

    expect(literal.body.totalCount).toBe(0);
    expect(anything.body.totalCount).toBe(1);
  });

  it("answers 200 for a keyword that is an invalid regular expression", async () => {
    const response = await list({ keyword: "(" });

    expect(response.status).toBe(200);
  });

  it("finds by email and phone number too", async () => {
    const patient = await createPatient();

    const byEmail = await list({ keyword: patient.email });
    const byPhone = await list({ keyword: patient.phoneNumber });

    expect(byEmail.body.items.map((p: { _id: string }) => p._id)).toContain(
      patient._id.toString()
    );
    expect(byPhone.body.totalCount).toBeGreaterThanOrEqual(1);
  });

  it("sorts on an allowed field in both directions", async () => {
    const tag = `Sort ${uniqueLetters()}`;
    await createPatient({ fullName: `${tag} b` });
    await createPatient({ fullName: `${tag} a` });

    const asc = await list({ keyword: tag, "sort-field": "fullName", "sort-direction": "asc" });
    const desc = await list({ keyword: tag, "sort-field": "fullName", "sort-direction": "desc" });

    const names = (body: { items: { fullName: string }[] }) =>
      body.items.map((p) => p.fullName);
    expect(names(asc.body)).toEqual([`${tag} a`, `${tag} b`]);
    expect(names(desc.body)).toEqual([`${tag} b`, `${tag} a`]);
  });

  it.each([
    ["limit is 0", { limit: 0 }, "limit"],
    ["limit is negative", { limit: -5 }, "limit"],
    ["limit is above 100", { limit: 101 }, "limit"],
    ["limit is not a number", { limit: "ten" }, "limit"],
    ["page is 0", { page: 0 }, "page"],
    ["page is negative", { page: -1 }, "page"],
    ["page is fractional", { page: 1.5 }, "page"],
    ["sort-field is not a patient field", { "sort-field": "password" }, "sort-field"],
    ["sort-field is an operator", { "sort-field": "$where" }, "sort-field"],
    ["sort-direction is unknown", { "sort-direction": "up" }, "sort-direction"],
    ["keyword is too long", { keyword: "k".repeat(101) }, "keyword"],
  ])("answers 422 naming the parameter when %s", async (_case, query, field) => {
    const response = await list(query);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual([field]);
  });

  it("answers 422 when keyword is an object", async () => {
    const response = await request(app)
      .get(`${PATIENTS}?keyword[$ne]=x`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
  });
});

describe("GET /patients/:id", () => {
  it("answers the patient", async () => {
    const patient = await createPatient();

    const response = await request(app)
      .get(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      _id: patient._id.toString(),
      fullName: patient.fullName,
    });
  });

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .get(`${PATIENTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(404);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const response = await request(app)
      .get(`${PATIENTS}/nope`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});

describe("PATCH /patients/:id", () => {
  it("updates the fields sent", async () => {
    const patient = await createPatient();
    const changes = { phoneNumber: phoneNumber(), email: `new-${unique()}@example.test` };

    const response = await request(app)
      .patch(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR())
      .send(changes);

    expect(response.status).toBe(200);
    expect(await Patients.findById(patient._id).lean()).toMatchObject({
      ...changes,
      fullName: patient.fullName,
    });
  });

  it("does not let the body change the medical history", async () => {
    const patient = await createPatient();

    await request(app)
      .patch(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ medicalHistoryId: fakeObjectId(), $unset: { fullName: 1 } });

    expect(await Patients.findById(patient._id).lean()).toMatchObject({
      medicalHistoryId: patient.medicalHistoryId,
      fullName: patient.fullName,
    });
  });

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .patch(`${PATIENTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR())
      .send({ fullName: "Nobody Here" });

    expect(response.status).toBe(404);
  });

  it("answers 400 when the change duplicates another patient", async () => {
    const existing = await createPatient();
    const patient = await createPatient({
      phoneNumber: existing.phoneNumber,
      birthDate: existing.birthDate,
    });

    const response = await request(app)
      .patch(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ fullName: existing.fullName });

    expect(response.status).toBe(400);
  });

  it.each([
    ["fullName is empty", { fullName: "" }, "fullName"],
    ["fullName has digits", { fullName: "R2D2" }, "fullName"],
    ["phoneNumber is not Tunisian", { phoneNumber: "612345678" }, "phoneNumber"],
    ["birthDate is not a date", { birthDate: "later" }, "birthDate"],
    ["birthDate is null", { birthDate: null }, "birthDate"],
    ["email is invalid", { email: "nope" }, "email"],
  ])("answers 422 naming the field when %s", async (_case, body, field) => {
    const patient = await createPatient();

    const response = await request(app)
      .patch(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR())
      .send(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const response = await request(app)
      .patch(`${PATIENTS}/nope`)
      .set("Authorization", as.DOCTOR())
      .send({});

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});

describe("DELETE /patients/:id", () => {
  it("archives the patient instead of deleting it", async () => {
    const patient = await createPatient();

    const response = await request(app)
      .delete(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    const stored = await Patients.findById(patient._id).lean();
    expect(stored).toMatchObject({
      fullName: patient.fullName,
      medicalHistoryId: patient.medicalHistoryId,
      archived: true,
    });
    expect(stored!.archivedAt).toBeInstanceOf(Date);
  });

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .delete(`${PATIENTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(404);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const response = await request(app)
      .delete(`${PATIENTS}/nope`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});
