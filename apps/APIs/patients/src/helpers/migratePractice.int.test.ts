import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import Patients, {
  PATIENT_IDENTITY_INDEX,
  PATIENT_IDENTITY_INDEX_BEFORE_PRACTICES,
} from "models/patients";
import { Types } from "mongoose";
import { newPatient, PRACTICE_B, useTestDatabase } from "test/helpers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";
import { migratePatientsToPractices } from "helpers/migratePractice";

useTestDatabase();

const info = vi.spyOn(logger, "info");

/** A patient as the previous version stored it: no practiceId. */
const legacyPatient = async (overrides: Record<string, unknown> = {}) => {
  const _id = new Types.ObjectId();
  await Patients.collection.insertOne({
    _id,
    ...newPatient(),
    birthDate: new Date("1990-05-17"),
    medicalHistoryId: new Types.ObjectId().toString(),
    createdAt: new Date("2025-01-01"),
    updatedAt: new Date("2025-01-01"),
    ...overrides,
  });
  return _id;
};

const keys = async () =>
  (await Patients.collection.indexes()).map((index) => ({
    key: index.key,
    unique: index.unique ?? false,
  }));

const snapshot = () => Patients.collection.find().sort({ _id: 1 }).toArray();

/** The collection as the previous version left it: only the old unique index. */
beforeEach(async () => {
  await Patients.collection.deleteMany({});
  await Patients.collection.dropIndexes();
  await Patients.collection.createIndex(PATIENT_IDENTITY_INDEX_BEFORE_PRACTICES, {
    unique: true,
  });
});

afterEach(() => {
  info.mockClear();
});

describe("migratePatientsToPractices", () => {
  it("places every patient without a practice in the first practice", async () => {
    const a = await legacyPatient();
    const b = await legacyPatient({ practiceId: null });

    const result = await migratePatientsToPractices();

    expect(result.patientsPlaced).toBe(2);
    for (const _id of [a, b])
      expect((await Patients.collection.findOne({ _id }))!.practiceId).toBe(
        FIRST_PRACTICE_ID
      );
  });

  it("leaves a patient that already has a practice untouched", async () => {
    const _id = await legacyPatient({ practiceId: PRACTICE_B });
    const before = await Patients.collection.findOne({ _id });

    const result = await migratePatientsToPractices();

    expect(result.patientsPlaced).toBe(0);
    expect(await Patients.collection.findOne({ _id })).toEqual(before);
  });

  it("replaces the old unique index by the practice one", async () => {
    await legacyPatient();

    const result = await migratePatientsToPractices();

    expect(result.identityIndex).toEqual({ created: true, dropped: 1 });
    const indexes = await keys();
    expect(indexes).toContainEqual({ key: PATIENT_IDENTITY_INDEX, unique: true });
    expect(indexes.map((index) => index.key)).not.toContainEqual(
      PATIENT_IDENTITY_INDEX_BEFORE_PRACTICES
    );
  });

  it("changes nothing on a second run and deletes nothing on either", async () => {
    await legacyPatient();
    await legacyPatient({ practiceId: PRACTICE_B });
    const count = await Patients.collection.countDocuments();

    await migratePatientsToPractices();
    const afterFirst = await snapshot();
    const indexesAfterFirst = await keys();
    const second = await migratePatientsToPractices();

    expect(second).toEqual({
      patientsPlaced: 0,
      identityIndex: { created: false, dropped: 0 },
    });
    expect(await snapshot()).toEqual(afterFirst);
    expect(await keys()).toEqual(indexesAfterFirst);
    expect(await Patients.collection.countDocuments()).toBe(count);
  });

  it("does not fail when the new index exists and the old one is gone", async () => {
    await Patients.collection.dropIndexes();
    await Patients.collection.createIndex(PATIENT_IDENTITY_INDEX, { unique: true });

    await expect(migratePatientsToPractices()).resolves.toMatchObject({
      identityIndex: { created: false, dropped: 0 },
    });
  });

  it("does not fail on an empty database", async () => {
    await Patients.collection.drop();

    await expect(migratePatientsToPractices()).resolves.toMatchObject({
      patientsPlaced: 0,
    });
    expect(await keys()).toContainEqual({ key: PATIENT_IDENTITY_INDEX, unique: true });
  });

  it("then allows the same identity in another practice and refuses it in the same one", async () => {
    const fields = {
      fullName: "Sami Trabelsi",
      birthDate: new Date("1980-02-02"),
      phoneNumber: "22123456",
    };
    await legacyPatient(fields);
    await migratePatientsToPractices();

    await expect(
      Patients.collection.insertOne({ ...fields, practiceId: PRACTICE_B })
    ).resolves.toBeTruthy();
    await expect(
      Patients.collection.insertOne({ ...fields, practiceId: FIRST_PRACTICE_ID })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("logs one summary line with the counts", async () => {
    await legacyPatient();
    await legacyPatient();

    await migratePatientsToPractices();

    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0][0]).toBe(
      `Practice migration: 2 patients placed in ${FIRST_PRACTICE_ID}; unique index on practiceId, fullName, birthDate, phoneNumber created; 1 old unique index on fullName, birthDate, phoneNumber dropped`
    );
  });
});
