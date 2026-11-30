/**
 * Practice isolation of the patients API (build step 2b): a member of
 * practice B never reads, lists, counts, changes or deletes a patient of
 * practice A, through any route, and a token without a practice gets 403.
 * Another practice's patient is answered exactly like a missing one.
 */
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
  PRACTICE_A,
  PRACTICE_B,
  request,
  sdkStub,
  uniqueLetters,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const PATIENTS = `${BASE}/patients`;

/** A letters-only tag, so it is a valid part of a full name. */
const tag = () => `Iso ${uniqueLetters()}`;

/** The stored patient, as raw data, to prove nothing changed. */
const stored = (id: unknown) => Patients.findById(id).lean();

/** An error body without its timestamp, to compare two errors. */
const withoutTimestamp = (body: Record<string, unknown>) => {
  const { timestamp: _timestamp, ...rest } = body;
  return rest;
};

describe("GET /patients", () => {
  it("lists, searches and counts only the caller's practice", async () => {
    const name = tag();
    await createPatient({ fullName: `${name} Ali` });
    await createPatient({ fullName: `${name} Bea` });
    await createPatient({ fullName: `${name} Cem`, practiceId: PRACTICE_B });

    const fromA = await request(app)
      .get(PATIENTS)
      .query({ keyword: name })
      .set("Authorization", as.DOCTOR(PRACTICE_A));
    const fromB = await request(app)
      .get(PATIENTS)
      .query({ keyword: name })
      .set("Authorization", as.DOCTOR(PRACTICE_B));

    expect(fromA.body.totalCount).toBe(2);
    expect(fromA.body.items.map((p: { fullName: string }) => p.fullName).sort()).toEqual([
      `${name} Ali`,
      `${name} Bea`,
    ]);
    expect(fromB.body).toMatchObject({ totalCount: 1, totalPages: 1 });
    expect(fromB.body.items).toEqual([
      expect.objectContaining({ fullName: `${name} Cem`, practiceId: PRACTICE_B }),
    ]);
  });

  it("answers an empty page and zero counts to a practice with none of the matches", async () => {
    const name = tag();
    await createPatient({ fullName: `${name} Only` });

    const response = await request(app)
      .get(PATIENTS)
      .query({ keyword: name })
      .set("Authorization", as.DOCTOR(PRACTICE_B));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      items: [],
      totalCount: 0,
      totalPages: 0,
      hasNextPage: false,
    });
  });

  it("never pages or sorts in another practice's patients", async () => {
    const name = tag();
    for (const suffix of ["Aa", "Bb", "Cc"])
      await createPatient({ fullName: `${name} ${suffix}`, practiceId: PRACTICE_B });
    await createPatient({ fullName: `${name} Ab` });

    const page = (pageNumber: number) =>
      request(app)
        .get(PATIENTS)
        .query({
          keyword: name,
          limit: 2,
          page: pageNumber,
          "sort-field": "fullName",
          "sort-direction": "asc",
        })
        .set("Authorization", as.DOCTOR(PRACTICE_B));
    const [first, second] = [await page(1), await page(2)];

    expect(first.body).toMatchObject({ totalCount: 3, totalPages: 2, hasNextPage: true });
    expect([...first.body.items, ...second.body.items].map((p: { fullName: string }) => p.fullName)).toEqual([
      `${name} Aa`,
      `${name} Bb`,
      `${name} Cc`,
    ]);
  });

  it("ignores a practiceId in the query", async () => {
    const name = tag();
    await createPatient({ fullName: `${name} Hidden` });

    const response = await request(app)
      .get(PATIENTS)
      .query({ keyword: name, practiceId: PRACTICE_A })
      .set("Authorization", as.DOCTOR(PRACTICE_B));

    expect(response.body.totalCount).toBe(0);
  });

  it("scopes GOD to its own practice too", async () => {
    const name = tag();
    await createPatient({ fullName: `${name} Kept` });

    const response = await request(app)
      .get(PATIENTS)
      .query({ keyword: name })
      .set("Authorization", as.GOD(PRACTICE_B));

    expect(response.body.totalCount).toBe(0);
  });
});

describe("GET /patients/:id", () => {
  it("answers another practice's patient exactly like a missing one", async () => {
    const patient = await createPatient();

    const foreign = await request(app)
      .get(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR(PRACTICE_B));
    const missing = await request(app)
      .get(`${PATIENTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR(PRACTICE_B));

    expect(foreign.status).toBe(404);
    expect(withoutTimestamp(foreign.body)).toEqual(withoutTimestamp(missing.body));
    expect(foreign.body.message).toBe("Patient not found");
    expect(JSON.stringify(foreign.body)).not.toContain(patient.fullName);
  });

  it("answers 404 to GOD of another practice", async () => {
    const patient = await createPatient();

    const response = await request(app)
      .get(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.GOD(PRACTICE_B));

    expect(response.status).toBe(404);
  });

  it("answers the patient to its own practice", async () => {
    const patient = await createPatient({ practiceId: PRACTICE_B });

    const response = await request(app)
      .get(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR(PRACTICE_B));

    expect(response.status).toBe(200);
    expect(response.body.practiceId).toBe(PRACTICE_B);
  });
});

describe("PATCH /patients/:id", () => {
  it("answers 404 for another practice's patient and changes nothing", async () => {
    const patient = await createPatient();
    const before = await stored(patient._id);

    const response = await request(app)
      .patch(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR(PRACTICE_B))
      .send({ fullName: "Taken Over", email: "taken@example.test" });

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Patient not found");
    expect(await stored(patient._id)).toEqual(before);
  });

  it("never moves a patient to another practice through the body", async () => {
    const patient = await createPatient();

    const response = await request(app)
      .patch(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR(PRACTICE_A))
      .send({ fullName: "Still Here", practiceId: PRACTICE_B });

    expect(response.status).toBe(200);
    expect(await stored(patient._id)).toMatchObject({
      fullName: "Still Here",
      practiceId: PRACTICE_A,
    });
  });

  it("allows a change to the identity of a patient of another practice", async () => {
    const inB = await createPatient({ practiceId: PRACTICE_B });
    const inA = await createPatient({
      phoneNumber: inB.phoneNumber,
      birthDate: inB.birthDate,
    });

    const response = await request(app)
      .patch(`${PATIENTS}/${inA._id}`)
      .set("Authorization", as.DOCTOR(PRACTICE_A))
      .send({ fullName: inB.fullName });

    expect(response.status).toBe(200);
  });
});

describe("DELETE /patients/:id", () => {
  it("answers 404 for another practice's patient and neither deletes nor archives it", async () => {
    const patient = await createPatient();

    const response = await request(app)
      .delete(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.DOCTOR(PRACTICE_B));

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Patient not found");
    expect(await stored(patient._id)).toMatchObject({ archived: false });
  });

  it("answers 404 to GOD of another practice and deletes nothing", async () => {
    const patient = await createPatient();

    const response = await request(app)
      .delete(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.GOD(PRACTICE_B));

    expect(response.status).toBe(404);
    expect(await stored(patient._id)).toMatchObject({ archived: false });
  });
});

describe("POST /patients/:id/restore", () => {
  it("answers 404 for another practice's archived patient and leaves it archived", async () => {
    const patient = await createPatient({ archived: true, archivedAt: new Date() });

    const response = await request(app)
      .post(`${PATIENTS}/${patient._id}/restore`)
      .set("Authorization", as.GOD(PRACTICE_B));

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Patient not found");
    expect(await stored(patient._id)).toMatchObject({ archived: true });
  });
});

describe("POST /patients", () => {
  it("stamps the caller's practice and ignores a practiceId in the body", async () => {
    const body = { ...newPatient(), practiceId: PRACTICE_A };

    const response = await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR(PRACTICE_B))
      .send(body);

    expect(response.status).toBe(201);
    const patient = await Patients.findOne({ fullName: body.fullName }).lean();
    expect(patient!.practiceId).toBe(PRACTICE_B);
  });

  it("creates the medical history with a service token of the caller's practice", async () => {
    await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR(PRACTICE_B))
      .send(newPatient());

    expect(sdkStub.calls).toHaveLength(1);
    const payload = validateTokenSecure(sdkStub.calls[0].authorization);
    expect(payload.practiceId).toBe(PRACTICE_B);
    expect(payload.userId).toBe("service:patients");
  });

  it("allows the same patient identity in two practices", async () => {
    const body = newPatient();
    const inA = await request(app).post(PATIENTS).set("Authorization", as.DOCTOR(PRACTICE_A)).send(body);

    const inB = await request(app).post(PATIENTS).set("Authorization", as.DOCTOR(PRACTICE_B)).send(body);

    expect([inA.status, inB.status]).toEqual([201, 201]);
    const saved = await Patients.find({ fullName: body.fullName }).lean();
    expect(saved.map((p) => p.practiceId).sort()).toEqual([PRACTICE_A, PRACTICE_B]);
  });

  it("still refuses the same identity twice in one practice, naming only the patient's fields", async () => {
    const body = newPatient();
    await request(app).post(PATIENTS).set("Authorization", as.DOCTOR(PRACTICE_B)).send(body);
    await request(app).post(PATIENTS).set("Authorization", as.DOCTOR(PRACTICE_A)).send(body);

    const response = await request(app)
      .post(PATIENTS)
      .set("Authorization", as.DOCTOR(PRACTICE_B))
      .send(body);

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body).sort()).toEqual(["birthDate", "fullName", "phoneNumber"]);
    expect(JSON.stringify(response.body)).not.toContain("practiceId");
    expect(JSON.stringify(response.body)).not.toContain(PRACTICE_A);
  });
});

describe("POST /patients/bulk", () => {
  const BULK = `${PATIENTS}/bulk`;

  it("stamps every patient with the caller's practice and its histories' tokens too", async () => {
    const body = [
      { ...newPatient(), practiceId: PRACTICE_A },
      { ...newPatient(), practiceId: PRACTICE_A },
    ];

    const response = await request(app)
      .post(BULK)
      .set("Authorization", as.DOCTOR(PRACTICE_B))
      .send(body);

    expect(response.status).toBe(201);
    const saved = await Patients.find({
      fullName: { $in: body.map((p) => p.fullName) },
    }).lean();
    expect(saved.map((p) => p.practiceId)).toEqual([PRACTICE_B, PRACTICE_B]);
    expect(
      sdkStub.calls.map((call) => validateTokenSecure(call.authorization).practiceId)
    ).toEqual([PRACTICE_B, PRACTICE_B]);
  });

  it("allows patients that exist in another practice", async () => {
    const existing = await createPatient();

    const response = await request(app)
      .post(BULK)
      .set("Authorization", as.DOCTOR(PRACTICE_B))
      .send([
        newPatient({
          fullName: existing.fullName,
          phoneNumber: existing.phoneNumber,
          birthDate: existing.birthDate.toISOString(),
        }),
      ]);

    expect(response.status).toBe(201);
  });
});

describe("a token without a practice", () => {
  const id = fakeObjectId();
  const routes: ["get" | "post" | "patch" | "delete", string, unknown][] = [
    ["get", PATIENTS, undefined],
    ["get", `${PATIENTS}/matches?birthDate=1990-05-17`, undefined],
    ["post", PATIENTS, newPatient()],
    ["post", `${PATIENTS}/bulk`, [newPatient()]],
    ["get", `${PATIENTS}/${id}`, undefined],
    ["patch", `${PATIENTS}/${id}`, { fullName: "Nobody Here" }],
    ["delete", `${PATIENTS}/${id}`, undefined],
  ];

  describe.each(["DOCTOR", "GOD"] as const)("of a %s", (role) => {
    it.each(routes)("gets 403 No practice on %s %s", async (method, path, body) => {
      const response = await request(app)
        [method](path)
        .set("Authorization", as[role](null))
        .send(body as object);

      expect(response.status).toBe(403);
      expect(response.body.message).toBe("No practice");
    });
  });

  it("creates nothing and calls no other service", async () => {
    const body = newPatient();

    await request(app).post(PATIENTS).set("Authorization", as.DOCTOR(null)).send(body);

    expect(await Patients.exists({ fullName: body.fullName })).toBeNull();
    expect(sdkStub.calls).toEqual([]);
  });

  it("changes and deletes nothing", async () => {
    const patient = await createPatient();
    const before = await stored(patient._id);

    await request(app)
      .patch(`${PATIENTS}/${patient._id}`)
      .set("Authorization", as.GOD(null))
      .send({ fullName: "Taken Over" });
    await request(app).delete(`${PATIENTS}/${patient._id}`).set("Authorization", as.GOD(null));

    expect(await stored(patient._id)).toEqual(before);
  });
});
