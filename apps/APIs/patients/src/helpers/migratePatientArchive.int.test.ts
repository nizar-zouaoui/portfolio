import Patients, {
  PATIENT_IDENTITY_INDEX,
  PATIENT_IDENTITY_INDEX_OPTIONS,
} from "models/patients";
import { Types } from "mongoose";
import { PRACTICE_A, uniqueLetters, useTestDatabase } from "test/helpers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";
import { migratePatientArchive } from "helpers/migratePatientArchive";

useTestDatabase();

const info = vi.spyOn(logger, "info");

/** A patient as the previous version stored it: no archive flag. */
const legacyPatient = async (extra: Record<string, unknown> = {}) => {
  const _id = new Types.ObjectId();
  await Patients.collection.insertOne({
    _id,
    fullName: `Legacy ${uniqueLetters()}`,
    birthDate: new Date("1980-02-02"),
    phoneNumber: "22123456",
    medicalHistoryId: new Types.ObjectId().toString(),
    practiceId: PRACTICE_A,
    ...extra,
  });
  return _id;
};

const identityIndexes = async () =>
  (await Patients.collection.indexes())
    .filter((index) => JSON.stringify(index.key) === JSON.stringify(PATIENT_IDENTITY_INDEX))
    .map((index) => ({
      name: index.name,
      unique: index.unique ?? false,
      partialFilterExpression: index.partialFilterExpression,
    }));

/** The collection as build step 6a left it: a unique index without a filter. */
beforeEach(async () => {
  await Patients.collection.deleteMany({});
  await Patients.collection.dropIndexes();
  await Patients.collection.createIndex({ ...PATIENT_IDENTITY_INDEX }, { unique: true });
  info.mockClear();
});

describe("migratePatientArchive", () => {
  it("gives every patient without the flag archived: false, touching nothing else", async () => {
    const ids = [await legacyPatient(), await legacyPatient({ phoneNumber: "22999888" })];
    const before = await Patients.collection.find({ _id: { $in: ids } }).sort({ _id: 1 }).toArray();

    const result = await migratePatientArchive();

    expect(result.flagged).toBe(2);
    expect(await Patients.collection.find({ _id: { $in: ids } }).sort({ _id: 1 }).toArray()).toEqual(
      before.map((patient) => ({ ...patient, archived: false }))
    );
  });

  it("replaces the unique index by the partial one, creating it before dropping the old one", async () => {
    await legacyPatient();
    const createIndex = vi.spyOn(Patients.collection, "createIndex");
    const dropIndex = vi.spyOn(Patients.collection, "dropIndex");

    const result = await migratePatientArchive();

    expect(result).toMatchObject({ created: true, dropped: 1 });
    expect(await identityIndexes()).toEqual([
      { name: PATIENT_IDENTITY_INDEX_OPTIONS.name, unique: true, partialFilterExpression: { archived: false } },
    ]);
    expect(createIndex.mock.invocationCallOrder[0]).toBeLessThan(dropIndex.mock.invocationCallOrder[0]);
    createIndex.mockRestore();
    dropIndex.mockRestore();
  });

  it("a second run changes nothing, deletes nothing, and logs one summary line", async () => {
    await legacyPatient();
    await migratePatientArchive();
    const documents = await Patients.collection.find().sort({ _id: 1 }).toArray();
    const indexes = await Patients.collection.indexes();
    info.mockClear();

    const second = await migratePatientArchive();

    expect(second).toEqual({ flagged: 0, created: false, dropped: 0 });
    expect(await Patients.collection.find().sort({ _id: 1 }).toArray()).toEqual(documents);
    expect(await Patients.collection.indexes()).toEqual(indexes);
    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0][0]).toBe(
      "Patient archive migration: 0 patients given archived: false; unique index on practiceId, fullName, birthDate, phoneNumber for active patients already present, 0 older patient identity index dropped"
    );
  });

  it("afterwards, an archived patient's identity can be used again, but not by two active patients", async () => {
    const fields = { fullName: `Sami ${uniqueLetters()}`, birthDate: new Date("1980-02-02"), phoneNumber: "22123456" };
    const old = await legacyPatient(fields);
    await migratePatientArchive();
    await Patients.collection.updateOne({ _id: old }, { $set: { archived: true } });

    await Patients.collection.insertOne({ ...fields, practiceId: PRACTICE_A, archived: false });

    await expect(
      Patients.collection.insertOne({ ...fields, practiceId: PRACTICE_A, archived: false })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("does not fail on an empty database", async () => {
    await Patients.collection.drop();

    await expect(migratePatientArchive()).resolves.toMatchObject({ flagged: 0, created: true, dropped: 0 });
  });
});
