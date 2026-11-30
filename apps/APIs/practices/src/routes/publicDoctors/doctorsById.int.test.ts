/**
 * GET /public/doctors-by-id (build step 5b): the public lookup the patient's
 * "My appointments" uses to name the doctor of each appointment. No token,
 * only visible doctors, only the public fields; the others are left out.
 */
import { PRACTICE_STATUS } from "@nizar-repo/practices-types";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import DoctorProfiles from "models/doctorProfiles";
import Practices from "models/practices";
import { app, BASE, createPractice, fieldPaths, request, unique, useTestDatabase } from "test/helpers";
import { describe, expect, it, vi } from "vitest";

// A status change calls the medical-histories API; no request leaves the process.
vi.mock("helpers/httpJson", () => import("test/httpJsonStub"));

import { DOCTORS_BY_ID_LIMIT } from "validators/doctorProfiles";

useTestDatabase();

const BY_ID = `${BASE}/public/doctors-by-id`;

const DOCTOR_KEYS = [
  "bio",
  "displayName",
  "doctorId",
  "languages",
  "practice",
  "slug",
  "specialities",
  "title",
];
const PRACTICE_KEYS = ["city", "country", "name", "phoneNumber", "postalCode", "slug", "street"];

const fullPractice = (overrides: Record<string, unknown> = {}) =>
  createPractice({
    address: { street: "12 Rue de Marseille", postalCode: "1000", city: "Tunis", country: "Tunisia" },
    phoneNumber: "+216 71 000 000",
    ...overrides,
  });

const createProfile = (practiceId: string, overrides: Record<string, unknown> = {}) => {
  const id = unique();
  return DoctorProfiles.create({
    userId: fakeObjectId(),
    practiceId,
    slug: `doctor-${id}`,
    displayName: `Doctor ${id}`,
    title: "Dr.",
    bio: "Gentle care.",
    specialities: ["Orthodontics"],
    languages: ["French"],
    isListed: true,
    ...overrides,
  });
};

const lookUp = (ids: string | string[] | undefined) =>
  request(app)
    .get(BY_ID)
    .query(ids === undefined ? {} : { ids });

describe("GET /public/doctors-by-id", () => {
  it("answers the visible doctors in the order asked, with exactly the public keys", async () => {
    const practice = (await fullPractice())._id.toString();
    const first = await createProfile(practice);
    const second = await createProfile(practice);

    const response = await lookUp(`${second.userId},${first.userId}`);

    expect(response.status).toBe(200);
    expect(response.body.map((doctor: { doctorId: string }) => doctor.doctorId)).toEqual([
      second.userId,
      first.userId,
    ]);
    for (const doctor of response.body) {
      expect(Object.keys(doctor).sort()).toEqual(DOCTOR_KEYS);
      expect(Object.keys(doctor.practice).sort()).toEqual(PRACTICE_KEYS);
    }
    expect(response.body[0]).toMatchObject({
      slug: second.slug,
      displayName: second.displayName,
      practice: { city: "Tunis", phoneNumber: "+216 71 000 000" },
    });
  });

  it("leaves out unknown, unlisted and suspended-practice doctors", async () => {
    const active = (await fullPractice())._id.toString();
    const suspended = (await fullPractice({ status: PRACTICE_STATUS.SUSPENDED }))._id.toString();
    const visible = await createProfile(active);
    const unlisted = await createProfile(active, { isListed: false });
    const hidden = await createProfile(suspended);

    const response = await lookUp(
      [fakeObjectId(), unlisted.userId, visible.userId, hidden.userId].join(",")
    );

    expect(response.status).toBe(200);
    expect(response.body.map((doctor: { doctorId: string }) => doctor.doctorId)).toEqual([
      visible.userId,
    ]);
  });

  it("accepts upper-case ids, spaces and repeats, answering each doctor once", async () => {
    const practice = (await fullPractice())._id.toString();
    const doctor = await createProfile(practice);

    const response = await lookUp(` ${doctor.userId.toUpperCase()} , ${doctor.userId}`);

    expect(response.body).toHaveLength(1);
  });

  it(`answers up to ${DOCTORS_BY_ID_LIMIT} ids and refuses more`, async () => {
    const ids = Array.from({ length: DOCTORS_BY_ID_LIMIT + 1 }, () => fakeObjectId());

    const atLimit = await lookUp(ids.slice(0, DOCTORS_BY_ID_LIMIT).join(","));
    const overLimit = await lookUp(ids.join(","));

    expect(atLimit.status).toBe(200);
    expect(atLimit.body).toEqual([]);
    expect(overLimit.status).toBe(422);
    expect(fieldPaths(overLimit.body)).toEqual(["ids"]);
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["not an id", "abc"],
    ["one bad id among good ones", `${"a".repeat(24)},nope`],
    ["an empty entry", `${"a".repeat(24)},`],
    ["repeated", ["a".repeat(24), "b".repeat(24)]],
  ])("answers 422 naming ids when it is %s", async (_case, ids) => {
    const response = await lookUp(ids);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["ids"]);
  });

  it("needs no token and ignores an invalid one", async () => {
    const practice = (await fullPractice())._id.toString();
    const doctor = await createProfile(practice);

    const response = await lookUp(doctor.userId).set("Authorization", "Bearer not-a-token");

    expect(response.status).toBe(200);
    expect(response.body).toHaveLength(1);
    expect(JSON.stringify(response.body)).not.toMatch(/userId|practiceId|isListed|_id/);
    await Practices.deleteMany({});
  });
});
