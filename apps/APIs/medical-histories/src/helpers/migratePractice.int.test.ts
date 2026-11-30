import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import Acts, { ACT_NAME_INDEX, ACT_NAME_INDEX_BEFORE_PRACTICES } from "models/acts";
import Appointments, {
  APPOINTMENT_HISTORY_INDEX,
  APPOINTMENT_HISTORY_INDEX_BEFORE_PRACTICES,
} from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { Types } from "mongoose";
import { PRACTICE_B, unique, useTestDatabase } from "test/helpers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";
import { migrateClinicalDataToPractices } from "helpers/migratePractice";

useTestDatabase();

const info = vi.spyOn(logger, "info");

/** Documents as the previous version stored them: no practiceId. */
const legacyAct = async (extra: Record<string, unknown> = {}) => {
  const _id = new Types.ObjectId();
  await Acts.collection.insertOne({
    _id,
    name: `Legacy ${unique()}`,
    price: 50,
    description: "Before practices",
    ...extra,
  });
  return _id;
};
const legacyHistory = async (extra: Record<string, unknown> = {}) => {
  const _id = new Types.ObjectId();
  await MedicalHistories.collection.insertOne({ _id, ...extra });
  return _id;
};
const legacyAppointment = async (extra: Record<string, unknown> = {}) => {
  const _id = new Types.ObjectId();
  const startsAt = new Date("2026-03-05T09:00:00.000Z");
  await Appointments.collection.insertOne({
    _id,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 30 * 60 * 1000),
    status: "COMPLETED",
    source: "PRACTICE",
    acts: [],
    confirmedPrice: 50,
    paymentStatus: "PAID",
    ...extra,
  });
  return _id;
};

const snapshot = async () => ({
  acts: await Acts.collection.find().sort({ _id: 1 }).toArray(),
  appointments: await Appointments.collection.find().sort({ _id: 1 }).toArray(),
  histories: await MedicalHistories.collection.find().sort({ _id: 1 }).toArray(),
});

const indexKeys = async (collection: typeof Acts.collection) =>
  (await collection.indexes()).map((index) => ({
    key: index.key,
    unique: index.unique ?? false,
  }));

/** The collections as the previous version left them: the old indexes only. */
beforeEach(async () => {
  for (const model of [Acts, Appointments, MedicalHistories]) {
    await model.collection.deleteMany({});
    await model.collection.dropIndexes();
  }
  await Acts.collection.createIndex(ACT_NAME_INDEX_BEFORE_PRACTICES, { unique: true });
  await Appointments.collection.createIndex(APPOINTMENT_HISTORY_INDEX_BEFORE_PRACTICES);
});

afterEach(() => {
  info.mockClear();
});

describe("migrateClinicalDataToPractices", () => {
  it("places every act, appointment and medical history without a practice in the first practice", async () => {
    const act = await legacyAct();
    const history = await legacyHistory();
    const linked = await legacyAppointment({ medicalHistoryId: history.toString() });
    const orphan = await legacyAppointment();

    const result = await migrateClinicalDataToPractices();

    expect(result).toMatchObject({
      actsPlaced: 1,
      appointmentsPlaced: 2,
      medicalHistoriesPlaced: 1,
    });
    expect((await Acts.collection.findOne({ _id: act }))!.practiceId).toBe(FIRST_PRACTICE_ID);
    expect((await MedicalHistories.collection.findOne({ _id: history }))!.practiceId).toBe(
      FIRST_PRACTICE_ID
    );
    for (const _id of [linked, orphan])
      expect((await Appointments.collection.findOne({ _id }))!.practiceId).toBe(
        FIRST_PRACTICE_ID
      );
  });

  it("leaves documents that already have a practice untouched", async () => {
    await legacyAct({ practiceId: PRACTICE_B });
    await legacyHistory({ practiceId: PRACTICE_B });
    await legacyAppointment({ practiceId: PRACTICE_B });
    const before = await snapshot();

    const result = await migrateClinicalDataToPractices();

    expect(result).toMatchObject({
      actsPlaced: 0,
      appointmentsPlaced: 0,
      medicalHistoriesPlaced: 0,
    });
    expect(await snapshot()).toEqual(before);
  });

  it("replaces the unique act name index and the appointment index", async () => {
    const result = await migrateClinicalDataToPractices();

    expect(result.actNameIndex).toEqual({ created: true, dropped: 1 });
    expect(result.appointmentHistoryIndex).toEqual({ created: true, dropped: 1 });
    const acts = await indexKeys(Acts.collection);
    expect(acts).toContainEqual({ key: ACT_NAME_INDEX, unique: true });
    expect(acts.map((index) => index.key)).not.toContainEqual(ACT_NAME_INDEX_BEFORE_PRACTICES);
    const appointments = await indexKeys(Appointments.collection);
    expect(appointments).toContainEqual({ key: APPOINTMENT_HISTORY_INDEX, unique: false });
    expect(appointments.map((index) => index.key)).not.toContainEqual(
      APPOINTMENT_HISTORY_INDEX_BEFORE_PRACTICES
    );
  });

  it("changes nothing on a second run and deletes nothing on either", async () => {
    await legacyAct();
    await legacyAct({ practiceId: PRACTICE_B });
    const history = await legacyHistory();
    await legacyAppointment({ medicalHistoryId: history.toString() });
    await legacyAppointment();
    const counts = async () => [
      await Acts.collection.countDocuments(),
      await Appointments.collection.countDocuments(),
      await MedicalHistories.collection.countDocuments(),
    ];
    const before = await counts();

    await migrateClinicalDataToPractices();
    const afterFirst = await snapshot();
    const second = await migrateClinicalDataToPractices();

    expect(second).toEqual({
      actsPlaced: 0,
      appointmentsPlaced: 0,
      medicalHistoriesPlaced: 0,
      actNameIndex: { created: false, dropped: 0 },
      appointmentHistoryIndex: { created: false, dropped: 0 },
    });
    expect(await snapshot()).toEqual(afterFirst);
    expect(await counts()).toEqual(before);
  });

  it("does not fail when the new indexes exist and the old ones are gone", async () => {
    await Acts.collection.dropIndexes();
    await Appointments.collection.dropIndexes();
    await Acts.collection.createIndex(ACT_NAME_INDEX, { unique: true });
    await Appointments.collection.createIndex(APPOINTMENT_HISTORY_INDEX);

    await expect(migrateClinicalDataToPractices()).resolves.toMatchObject({
      actNameIndex: { created: false, dropped: 0 },
      appointmentHistoryIndex: { created: false, dropped: 0 },
    });
  });

  it("does not fail on an empty database", async () => {
    for (const model of [Acts, Appointments, MedicalHistories]) await model.collection.drop();

    await expect(migrateClinicalDataToPractices()).resolves.toMatchObject({
      actsPlaced: 0,
      appointmentsPlaced: 0,
      medicalHistoriesPlaced: 0,
    });
  });

  it("then allows an act name in another practice and refuses it in the same one", async () => {
    await legacyAct({ name: "Scaling" });
    await migrateClinicalDataToPractices();

    await expect(
      Acts.collection.insertOne({ name: "Scaling", price: 1, practiceId: PRACTICE_B })
    ).resolves.toBeTruthy();
    await expect(
      Acts.collection.insertOne({ name: "Scaling", price: 1, practiceId: FIRST_PRACTICE_ID })
    ).rejects.toMatchObject({ code: 11000 });
  });

  it("logs one summary line with the counts", async () => {
    await legacyAct();
    await legacyHistory();
    await legacyAppointment();
    await legacyAppointment();

    await migrateClinicalDataToPractices();

    expect(info).toHaveBeenCalledTimes(1);
    expect(info.mock.calls[0][0]).toBe(
      `Practice migration: 1 acts, 2 appointments and 1 medical histories placed in ${FIRST_PRACTICE_ID}; ` +
        "unique index on practiceId, name created, 1 old unique index on name dropped; " +
        "appointment index on practiceId, medicalHistoryId, startsAt created, 1 old index on medicalHistoryId, startsAt dropped"
    );
  });
});
