import Acts from "models/acts";
import Appointments from "models/appointments";
import { Types } from "mongoose";
import { PRACTICE_A, PRACTICE_B, unique, useTestDatabase } from "test/helpers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";
import { migrateActSnapshots } from "helpers/migrateActSnapshots";

useTestDatabase();

const info = vi.spyOn(logger, "info");

const act = async (practiceId = PRACTICE_A, extra: Record<string, unknown> = {}) => {
  const _id = new Types.ObjectId();
  const doc = { _id, name: `Act ${unique()}`, price: 40, practiceId, archived: false, ...extra };
  await Acts.collection.insertOne(doc);
  return doc;
};

/** An appointment as the previous version stored it. */
const appointment = async (acts: Record<string, unknown>[], practiceId = PRACTICE_A) => {
  const _id = new Types.ObjectId();
  await Appointments.collection.insertOne({
    _id,
    practiceId,
    medicalHistoryId: new Types.ObjectId().toString(),
    startsAt: new Date("2026-03-05T09:00:00.000Z"),
    endsAt: new Date("2026-03-05T09:30:00.000Z"),
    status: "COMPLETED",
    source: "PRACTICE",
    acts: acts.map((entry) => ({ _id: new Types.ObjectId(), ...entry })),
    confirmedPrice: 50,
    paymentStatus: "PAID",
  });
  return _id;
};

const actsOf = async (id: Types.ObjectId) =>
  ((await Appointments.collection.findOne({ _id: id }))!.acts as Record<string, unknown>[]).map(
    ({ _id, ...entry }) => entry
  );

beforeEach(async () => {
  await Appointments.collection.deleteMany({});
  await Acts.collection.deleteMany({});
  info.mockClear();
});

describe("migrateActSnapshots", () => {
  it("fills the name and price of each entry from the act as it is now, keeping teeth and order", async () => {
    const first = await act(PRACTICE_A, { price: 80 });
    const archived = await act(PRACTICE_A, { price: 15, archived: true });
    const id = await appointment([
      { id: first._id.toString(), teeth: "11" },
      { id: archived._id.toString() },
    ]);

    const result = await migrateActSnapshots();

    expect(result).toEqual({ appointmentsUpdated: 1, entriesFilled: 2, entriesWithoutAct: 0 });
    expect(await actsOf(id)).toEqual([
      { id: first._id.toString(), teeth: "11", name: first.name, price: 80 },
      { id: archived._id.toString(), name: archived.name, price: 15 },
    ]);
  });

  it("never replaces a stored value and fills only a missing one", async () => {
    const current = await act(PRACTICE_A, { price: 99 });
    const id = await appointment([
      { id: current._id.toString(), name: "Booked name", price: 45 },
      { id: current._id.toString(), name: "Name only" },
    ]);

    await migrateActSnapshots();

    expect(await actsOf(id)).toEqual([
      { id: current._id.toString(), name: "Booked name", price: 45 },
      { id: current._id.toString(), name: "Name only", price: 99 },
    ]);
  });

  it("leaves an entry whose act no longer exists as it is, and fills the others", async () => {
    const existing = await act();
    const gone = new Types.ObjectId().toString();
    const id = await appointment([{ id: gone, teeth: "21" }, { id: existing._id.toString() }]);

    const result = await migrateActSnapshots();

    expect(result).toEqual({ appointmentsUpdated: 1, entriesFilled: 1, entriesWithoutAct: 1 });
    expect(await actsOf(id)).toEqual([
      { id: gone, teeth: "21" },
      { id: existing._id.toString(), name: existing.name, price: existing.price },
    ]);
  });

  it("never reads an act of another practice", async () => {
    const foreign = await act(PRACTICE_B, { price: 7 });
    const id = await appointment([{ id: foreign._id.toString() }], PRACTICE_A);

    const result = await migrateActSnapshots();

    expect(result).toEqual({ appointmentsUpdated: 0, entriesFilled: 0, entriesWithoutAct: 1 });
    expect(await actsOf(id)).toEqual([{ id: foreign._id.toString() }]);
  });

  it("a second run writes nothing and deletes nothing", async () => {
    const existing = await act();
    await appointment([{ id: existing._id.toString() }]);
    await appointment([{ id: new Types.ObjectId().toString() }]);
    await appointment([]);
    await migrateActSnapshots();
    const before = await Appointments.collection.find().sort({ _id: 1 }).toArray();
    const updateOne = vi.spyOn(Appointments.collection, "updateOne");
    info.mockClear();

    const second = await migrateActSnapshots();

    expect(second).toEqual({ appointmentsUpdated: 0, entriesFilled: 0, entriesWithoutAct: 1 });
    expect(updateOne).not.toHaveBeenCalled();
    expect(await Appointments.collection.find().sort({ _id: 1 }).toArray()).toEqual(before);
    expect(info.mock.calls[0][0]).toBe(
      "Act snapshot migration: 0 act entries of 0 appointments given the act's name and price; 1 entries left as they are (act no longer exists in the practice)"
    );
    updateOne.mockRestore();
  });

  it("does not overwrite acts that changed since they were read", async () => {
    const existing = await act();
    const id = await appointment([{ id: existing._id.toString() }]);
    const updateOne = Appointments.collection.updateOne.bind(Appointments.collection);
    const spy = vi.spyOn(Appointments.collection, "updateOne").mockImplementationOnce(async (filter, update) => {
      // The practice changes the acts between the read and the write.
      await Appointments.collection.updateOne({ _id: id }, { $set: { acts: [{ id: "changed" }] } });
      return updateOne(filter, update);
    });

    const result = await migrateActSnapshots();

    expect(result.appointmentsUpdated).toBe(0);
    expect(await actsOf(id)).toEqual([{ id: "changed" }]);
    spy.mockRestore();
  });
});
