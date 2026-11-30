/**
 * Archive instead of delete for patients (build step 6b): DELETE
 * /patients/:id archives, GET /patients lists active or archived patients,
 * the medicalHistoryIds lookup still finds archived ones (with the flag),
 * GET /patients/matches never suggests them, POST /patients/:id/restore
 * restores, and the identity is unique among active patients only.
 */
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import Patients from "models/patients";
import { randomInt } from "node:crypto";
import { RESTORE_IDENTITY_TAKEN_MESSAGE } from "services/patients";
import {
  app,
  as,
  BASE,
  createPatient,
  fieldPaths,
  newPatient,
  PRACTICE_B,
  request,
  sdkStub,
  uniqueLetters,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const PATIENTS = `${BASE}/patients`;

const archive = (id: unknown, header = as.DOCTOR()) =>
  request(app).delete(`${PATIENTS}/${id}`).set("Authorization", header);
const restore = (id: unknown, header = as.DOCTOR()) =>
  request(app).post(`${PATIENTS}/${id}/restore`).set("Authorization", header);
const list = (query: Record<string, unknown> = {}, header = as.DOCTOR()) =>
  request(app).get(PATIENTS).query({ limit: 100, ...query }).set("Authorization", header);
const idsIn = (body: { items: { _id: string }[] }) => body.items.map((patient) => patient._id);
/** A birth date no other test uses. */
const uniqueBirthDate = () =>
  new Date(Date.UTC(1900 + randomInt(0, 100), 0, 1 + randomInt(0, 365))).toISOString().slice(0, 10);

describe("DELETE /patients/:id archives", () => {
  it("keeps the patient with its record and marks it archived, calling no other service", async () => {
    const patient = await createPatient();

    const response = await archive(patient._id);

    expect(response.status).toBe(200);
    expect(await Patients.findById(patient._id).lean()).toMatchObject({
      fullName: patient.fullName,
      phoneNumber: patient.phoneNumber,
      medicalHistoryId: patient.medicalHistoryId,
      archived: true,
    });
    expect(sdkStub.calls).toEqual([]);
  });

  it("is idempotent: a second archive answers 200 and keeps the first archivedAt", async () => {
    const patient = await createPatient();
    await archive(patient._id);
    const first = (await Patients.findById(patient._id).lean())!.archivedAt;

    const again = await archive(patient._id);

    expect(again.status).toBe(200);
    expect((await Patients.findById(patient._id).lean())!.archivedAt).toEqual(first);
  });

  it("answers 404 for an unknown id and for another practice's patient, which stays active", async () => {
    const patient = await createPatient();

    const unknown = await archive(fakeObjectId());
    const foreign = await archive(patient._id, as.DOCTOR(PRACTICE_B));

    expect(unknown.status).toBe(404);
    expect(foreign.status).toBe(404);
    expect(foreign.body.message).toBe(unknown.body.message);
    expect(await Patients.findById(patient._id).lean()).toMatchObject({ archived: false });
  });
});

describe("GET /patients with archived", () => {
  it("lists the active patients by default and the archived ones with archived=true", async () => {
    const tag = uniqueLetters();
    const active = await createPatient({ fullName: `Active ${tag}` });
    const archived = await createPatient({ fullName: `Archived ${tag}` });
    await archive(archived._id);

    const byDefault = await list({ keyword: tag });
    const explicitFalse = await list({ keyword: tag, archived: "false" });
    const onlyArchived = await list({ keyword: tag, archived: "true" });

    expect(idsIn(byDefault.body)).toEqual([active._id.toString()]);
    expect(byDefault.body.totalCount).toBe(1);
    expect(idsIn(explicitFalse.body)).toEqual([active._id.toString()]);
    expect(idsIn(onlyArchived.body)).toEqual([archived._id.toString()]);
    expect(onlyArchived.body.items[0]).toMatchObject({ archived: true });
  });

  it("never lists another practice's archived patients", async () => {
    const tag = uniqueLetters();
    const foreign = await createPatient({ fullName: `Foreign ${tag}`, practiceId: PRACTICE_B });
    await archive(foreign._id, as.DOCTOR(PRACTICE_B));

    const response = await list({ keyword: tag, archived: "true" });

    expect(response.body.items).toEqual([]);
  });

  it.each([
    ["another word", "yes"],
    ["a repeated parameter", ["true", "false"]],
    ["an empty value", ""],
  ])("answers 422 naming archived for %s", async (_case, value) => {
    const response = await list({ archived: value });

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["archived"]);
  });

  it("the medicalHistoryIds lookup finds archived patients too, each with its flag", async () => {
    const active = await createPatient();
    const archived = await createPatient();
    await archive(archived._id);

    const response = await list({ medicalHistoryIds: `${active.medicalHistoryId},${archived.medicalHistoryId}` });

    expect(response.status).toBe(200);
    const byId = new Map(response.body.items.map((item: { _id: string }) => [item._id, item]));
    expect(byId.get(archived._id.toString())).toMatchObject({ archived: true });
    expect(byId.get(active._id.toString())).toMatchObject({ archived: false });
    expect(response.body.totalCount).toBe(2);
  });

  it("the medicalHistoryIds lookup with archived=false leaves archived patients out", async () => {
    const archived = await createPatient();
    await archive(archived._id);

    const response = await list({ medicalHistoryIds: archived.medicalHistoryId, archived: "false" });

    expect(response.body.items).toEqual([]);
  });

  it("still answers an archived patient by id, with its flag", async () => {
    const patient = await createPatient();
    await archive(patient._id);

    const response = await request(app).get(`${PATIENTS}/${patient._id}`).set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ fullName: patient.fullName, archived: true });
  });
});

describe("GET /patients/matches leaves archived patients out", () => {
  it("suggests the active patient only", async () => {
    const birthDate = uniqueBirthDate();
    const name = `Amira ${uniqueLetters()}`;
    const archived = await createPatient({ fullName: name, birthDate });
    await archive(archived._id);
    const active = await createPatient({ fullName: name, birthDate, phoneNumber: `9${randomInt(1000000, 9999999)}` });

    const response = await request(app)
      .get(`${PATIENTS}/matches`)
      .query({ fullName: name, birthDate })
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(response.body.map((match: { _id: string }) => match._id)).toEqual([active._id.toString()]);
  });
});

describe("POST /patients/:id/restore", () => {
  it("restores an archived patient, who is listed again", async () => {
    const patient = await createPatient();
    await archive(patient._id);

    const response = await restore(patient._id);

    expect(response.status).toBe(200);
    const stored = await Patients.findById(patient._id).lean();
    expect(stored!.archived).toBe(false);
    expect(stored).not.toHaveProperty("archivedAt");
    expect(stored!.medicalHistoryId).toBe(patient.medicalHistoryId);
    expect(idsIn((await list({ keyword: patient.fullName })).body)).toEqual([patient._id.toString()]);
  });

  it("is idempotent for a patient that is not archived", async () => {
    const patient = await createPatient();

    expect((await restore(patient._id)).status).toBe(200);
    expect(await Patients.findById(patient._id).lean()).toMatchObject({ archived: false });
  });

  it("answers 409 with a clear message when an active patient has the same identity, and changes nothing", async () => {
    const body = newPatient();
    const old = await createPatient(body);
    await archive(old._id);
    const created = await request(app).post(PATIENTS).set("Authorization", as.DOCTOR()).send(body);
    expect(created.status).toBe(201);

    const response = await restore(old._id);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(RESTORE_IDENTITY_TAKEN_MESSAGE);
    expect(await Patients.findById(old._id).lean()).toMatchObject({ archived: true });
  });

  it("answers 404 for an unknown id and 422 for a malformed one", async () => {
    expect((await restore(fakeObjectId())).status).toBe(404);
    const malformed = await restore("nope");
    expect(malformed.status).toBe(422);
    expect(fieldPaths(malformed.body)).toEqual(["id"]);
  });

  it("is refused to an account without WRITE on patients", async () => {
    const patient = await createPatient({ archived: true });

    expect((await restore(patient._id, as.USER())).status).toBe(403);
    expect(await Patients.findById(patient._id).lean()).toMatchObject({ archived: true });
  });
});

describe("the identity is unique among active patients only", () => {
  it("lets a new patient take an archived patient's identity", async () => {
    const body = newPatient();
    const old = await createPatient(body);
    await archive(old._id);

    const response = await request(app).post(PATIENTS).set("Authorization", as.DOCTOR()).send(body);

    expect(response.status).toBe(201);
    expect(await Patients.countDocuments({ fullName: body.fullName })).toBe(2);
  });

  it("still refuses two active patients with one identity (400 naming the fields)", async () => {
    const body = newPatient();
    await createPatient(body);

    const response = await request(app).post(PATIENTS).set("Authorization", as.DOCTOR()).send(body);

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body)).not.toContain("practiceId");
  });
});
