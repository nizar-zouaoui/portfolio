import Appointments, {
  ONLINE_BOOKING_SLOTS_INDEX_OPTIONS,
} from "models/appointments";
import { useTestDatabase } from "test/helpers";
import { describe, expect, it } from "vitest";

import { migrateBookingIndex } from "helpers/migrateBookingIndex";

useTestDatabase();

const NAME = ONLINE_BOOKING_SLOTS_INDEX_OPTIONS.name;

const bookingIndex = async () =>
  (await Appointments.collection.indexes()).find((index) => index.name === NAME);

const dropIfThere = async () => {
  if (await bookingIndex()) await Appointments.collection.dropIndex(NAME);
};

describe("migrateBookingIndex", () => {
  it("creates the unique partial index when it is missing, and a second run changes nothing", async () => {
    await dropIfThere();

    const first = await migrateBookingIndex();
    const second = await migrateBookingIndex();

    expect(first).toEqual({ created: true, dropped: 0 });
    expect(second).toEqual({ created: false, dropped: 0 });
    expect(await bookingIndex()).toMatchObject({
      key: { doctorId: 1, slots: 1 },
      unique: true,
      partialFilterExpression: { status: "BOOKED", source: "ONLINE" },
    });
  });

  it("replaces an index of that name with other options", async () => {
    await dropIfThere();
    await Appointments.collection.createIndex({ doctorId: 1, slots: 1 }, { name: NAME });

    const result = await migrateBookingIndex();

    expect(result).toEqual({ created: true, dropped: 1 });
    expect(await bookingIndex()).toMatchObject({ unique: true });
    expect(await migrateBookingIndex()).toEqual({ created: false, dropped: 0 });
  });

  it("leaves the other indexes alone", async () => {
    const before = (await Appointments.collection.indexes()).map((index) => index.name).sort();

    await migrateBookingIndex();

    expect((await Appointments.collection.indexes()).map((index) => index.name).sort()).toEqual(before);
  });
});
