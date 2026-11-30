import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { Types } from "mongoose";
import {
  createAct,
  createMedicalHistory,
  PRACTICE_A,
  unique,
  useTestDatabase,
} from "test/helpers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";
import { migrateAppointments } from "helpers/migrateAppointments";
import { migrateClinicalDataToPractices } from "helpers/migratePractice";

useTestDatabase();

const NOW = new Date("2026-11-30T12:00:00.000Z");
const PAST = new Date("2026-03-05T09:00:00.000Z");
const FUTURE = new Date("2027-01-10T15:30:00.000Z");
const MINUTE = 60 * 1000;

/**
 * An appointment as the previous version stored it: written past the schema,
 * with `date` and no reference to its medical history.
 */
const legacyAppointment = async (date: Date, extra: Record<string, unknown> = {}) => {
  const act = await createAct();
  const _id = new Types.ObjectId();
  await Appointments.collection.insertOne({
    _id,
    date,
    notes: `Legacy ${unique()}`,
    acts: [{ _id: new Types.ObjectId(), id: act._id.toString(), teeth: "11" }],
    confirmedPrice: 80,
    paymentStatus: "PAID",
    createdAt: date,
    updatedAt: date,
    ...extra,
  });
  return _id;
};

/** A medical history as the previous version stored it: a list of ids. */
const legacyHistory = async (appointmentIds: Types.ObjectId[], _id = new Types.ObjectId()) => {
  await MedicalHistories.collection.insertOne({
    _id,
    appointmentIds: appointmentIds.map((id) => id.toString()),
  });
  return _id;
};

const rawAppointment = (_id: Types.ObjectId) => Appointments.collection.findOne({ _id });
const rawHistory = (_id: Types.ObjectId) => MedicalHistories.collection.findOne({ _id });

const snapshot = async () => ({
  appointments: await Appointments.collection.find().sort({ _id: 1 }).toArray(),
  histories: await MedicalHistories.collection.find().sort({ _id: 1 }).toArray(),
});

const warn = vi.spyOn(logger, "warn");
const info = vi.spyOn(logger, "info");

// Each test starts from empty collections, so its counts are its own.
beforeEach(async () => {
  await Appointments.collection.deleteMany({});
  await MedicalHistories.collection.deleteMany({});
  warn.mockClear();
  info.mockClear();
});

afterEach(() => {
  warn.mockClear();
  info.mockClear();
});

describe("migrateAppointments", () => {
  it("links the listed appointments to their history and removes the list", async () => {
    const first = await legacyAppointment(PAST);
    const second = await legacyAppointment(FUTURE);
    const history = await legacyHistory([first, second]);

    const result = await migrateAppointments(NOW);

    expect(result).toMatchObject({ linked: 2, historiesUnlisted: 1 });
    expect(await rawHistory(history)).not.toHaveProperty("appointmentIds");
    for (const id of [first, second])
      expect((await rawAppointment(id))!.medicalHistoryId).toBe(history.toString());
  });

  it("turns date into startsAt and a 30-minute endsAt and removes date", async () => {
    const id = await legacyAppointment(PAST);
    await legacyHistory([id]);

    await migrateAppointments(NOW);

    const stored = await rawAppointment(id);
    expect(stored).not.toHaveProperty("date");
    expect(stored!.startsAt).toEqual(PAST);
    expect(stored!.endsAt).toEqual(new Date(PAST.getTime() + 30 * MINUTE));
  });

  it("makes a past appointment COMPLETED, a future one BOOKED, both PRACTICE", async () => {
    const past = await legacyAppointment(PAST);
    const future = await legacyAppointment(FUTURE);
    await legacyHistory([past, future]);

    const result = await migrateAppointments(NOW);

    expect(await rawAppointment(past)).toMatchObject({
      status: "COMPLETED",
      source: "PRACTICE",
    });
    expect(await rawAppointment(future)).toMatchObject({
      status: "BOOKED",
      source: "PRACTICE",
    });
    expect(result).toMatchObject({ datesConverted: 2, statusesSet: 2, sourcesSet: 2 });
  });

  it("keeps every other field of the appointment", async () => {
    const id = await legacyAppointment(PAST);
    await legacyHistory([id]);
    const before = await rawAppointment(id);

    await migrateAppointments(NOW);

    const after = await rawAppointment(id);
    for (const field of ["notes", "acts", "confirmedPrice", "paymentStatus", "createdAt", "updatedAt"])
      expect(after![field]).toEqual(before![field]);
  });

  it("gives the result the API can read and list, once the practice migration that follows has run", async () => {
    const id = await legacyAppointment(PAST);
    const history = await legacyHistory([id]);

    // As at start-up: the appointment migration, then the practice one.
    await migrateAppointments(NOW);
    await migrateClinicalDataToPractices();

    const listed = await Appointments.find({ medicalHistoryId: history.toString() }).lean();
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ _id: id, status: "COMPLETED", source: "PRACTICE" });
    await expect(Appointments.findById(id).orFail().then((doc) => doc.validate())).resolves.toBeUndefined();
  });

  it("changes nothing on a second run and says so in its counts", async () => {
    const past = await legacyAppointment(PAST);
    const future = await legacyAppointment(FUTURE);
    await legacyHistory([past, future]);
    await legacyAppointment(PAST); // an orphan
    await migrateAppointments(NOW);
    const before = await snapshot();

    const result = await migrateAppointments(NOW);

    expect(await snapshot()).toEqual(before);
    expect(result).toEqual({
      historiesUnlisted: 0,
      linked: 0,
      listedTwice: 0,
      listedMissing: 0,
      datesConverted: 0,
      statusesSet: 0,
      sourcesSet: 0,
      orphans: 1,
    });
  });

  it("gives an appointment listed by two histories to the first one and logs it", async () => {
    const shared = await legacyAppointment(PAST);
    // ObjectIds made in this order sort in this order: older history first.
    const older = await legacyHistory([shared]);
    const newer = await legacyHistory([shared]);

    const result = await migrateAppointments(NOW);

    expect((await rawAppointment(shared))!.medicalHistoryId).toBe(older.toString());
    expect(result).toMatchObject({ linked: 1, listedTwice: 1, historiesUnlisted: 2 });
    expect(await rawHistory(newer)).not.toHaveProperty("appointmentIds");
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        `appointment ${shared} is also listed by medical history ${newer}; it stays in medical history ${older}`
      )
    );
  });

  it("leaves an orphan appointment alone, converted but unlinked, and warns with the count", async () => {
    const orphan = await legacyAppointment(PAST);

    const result = await migrateAppointments(NOW);

    const stored = await rawAppointment(orphan);
    expect(stored).not.toHaveProperty("medicalHistoryId");
    expect(stored!.startsAt).toEqual(PAST);
    expect(result.orphans).toBe(1);
    expect(warn).toHaveBeenCalledWith(
      "Appointment migration: 1 appointments belong to no medical history; left unchanged."
    );
  });

  it("counts only PRACTICE appointments as orphans, not online bookings without a history", async () => {
    await legacyAppointment(PAST); // becomes PRACTICE, no history: an orphan
    await legacyAppointment(PAST, { source: APPOINTMENT_SOURCE.ONLINE });
    await legacyAppointment(FUTURE, { source: APPOINTMENT_SOURCE.ONLINE });

    const result = await migrateAppointments(NOW);

    expect(result.orphans).toBe(1);
    expect(warn).toHaveBeenCalledWith(
      "Appointment migration: 1 appointments belong to no medical history; left unchanged."
    );
  });

  it("warns about no orphan when only online bookings lack a history", async () => {
    await legacyAppointment(FUTURE, { source: APPOINTMENT_SOURCE.ONLINE });

    const result = await migrateAppointments(NOW);

    expect(result.orphans).toBe(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it("does not touch an appointment already in the new shape", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();
    await Appointments.create({
      practiceId: PRACTICE_A,
      medicalHistoryId: history._id.toString(),
      startsAt: PAST,
      endsAt: new Date(PAST.getTime() + 50 * MINUTE),
      status: APPOINTMENT_STATUS.NO_SHOW,
      source: APPOINTMENT_SOURCE.ONLINE,
      acts: [{ id: act._id.toString() }],
      confirmedPrice: 10,
    });
    const before = await snapshot();

    const result = await migrateAppointments(NOW);

    expect(await snapshot()).toEqual(before);
    expect(result).toMatchObject({ linked: 0, datesConverted: 0, statusesSet: 0, sourcesSet: 0 });
  });

  it("does not move an appointment that already has a history when a list names it", async () => {
    const owner = await createMedicalHistory();
    const id = await legacyAppointment(PAST, { medicalHistoryId: owner._id.toString() });
    const lister = await legacyHistory([id]);

    const result = await migrateAppointments(NOW);

    expect((await rawAppointment(id))!.medicalHistoryId).toBe(owner._id.toString());
    expect(result).toMatchObject({ linked: 0, listedTwice: 1 });
    expect(await rawHistory(lister)).not.toHaveProperty("appointmentIds");
  });

  it("counts a listed id that matches no appointment, and deletes nothing", async () => {
    const missing = new Types.ObjectId();
    const kept = await legacyAppointment(PAST);
    const history = await legacyHistory([missing, kept]);

    const result = await migrateAppointments(NOW);

    expect(result).toMatchObject({ linked: 1, listedMissing: 1 });
    expect(await Appointments.collection.countDocuments()).toBe(1);
    expect(await MedicalHistories.collection.countDocuments({ _id: history })).toBe(1);
  });

  it("never deletes an appointment or a medical history", async () => {
    const a = await legacyAppointment(PAST);
    const b = await legacyAppointment(FUTURE);
    await legacyAppointment(PAST); // orphan
    await legacyHistory([a, b]);
    await legacyHistory([a]);
    await legacyHistory([]);

    await migrateAppointments(NOW);
    await migrateAppointments(NOW);

    expect(await Appointments.collection.countDocuments()).toBe(3);
    expect(await MedicalHistories.collection.countDocuments()).toBe(3);
  });

  it("logs one summary line with the counts", async () => {
    const id = await legacyAppointment(PAST);
    await legacyHistory([id]);

    await migrateAppointments(NOW);

    expect(info).toHaveBeenCalledOnce();
    expect(info).toHaveBeenCalledWith(
      "Appointment migration: 1 appointments linked from 1 medical history lists (0 listed twice, 0 listed but missing), 1 dates converted, 1 statuses and 1 sources set, 0 orphans"
    );
  });
});
