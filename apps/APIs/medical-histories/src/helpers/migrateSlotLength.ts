/**
 * Start-up migration of slot length per act (D45): the practice-wide slot
 * length is gone, the act's duration decides.
 *
 * 1. Every booking settings document that still has `slotMinutes` loses it
 *    (`$unset`); nothing else of the document changes.
 * 2. Every online booking that has not ended, of any status, gets its
 *    `slots` (the units the unique index ONLINE_BOOKING_SLOTS_INDEX
 *    compares) in the 5-minute units new bookings use, instead of units of
 *    the former slot length. The index is partial (status BOOKED and source
 *    ONLINE), so the units of a cancelled, completed or no-show booking are
 *    not in the index and cannot block anything; they are brought along so
 *    that a booking the practice sets back to BOOKED never carries old
 *    units (updateAppointmentData also recomputes them on that change). Mixed units could otherwise refuse a booking that touches no
 *    existing one, or miss an overlap when the practice moves or books an
 *    old one again. Each write is conditional on the booking's start, end
 *    and status being unchanged (a booking set back to BOOKED in between is
 *    left to that update's own recomputation). Every 5-minute unit lies inside one unit of
 *    any former length (all were multiples of 5, counted from midnight), so
 *    two bookings that shared no unit before share none now; should one
 *    still collide (hand-made data), it is left as it is and counted.
 *
 * It filters on what it changes (a document without `slotMinutes`, a
 * booking whose units are already right), so a second run changes nothing,
 * and it never deletes a document.
 */
import { APPOINTMENT_SOURCE } from "@nizar-repo/medical-histories-types/enums";
import Appointments from "models/appointments";
import BookingSettings from "models/bookingSettings";
import { isDeepStrictEqual } from "node:util";

import logger from "helpers/logger";
import { occupiedSlotStarts, SlotInputError } from "helpers/slots";

export interface SlotLengthMigrationResult {
  /** Booking settings documents that lost `slotMinutes`. */
  settingsCleared: number;
  /** Online bookings whose `slots` were rewritten in 5-minute units. */
  bookingsReunited: number;
  /** Online bookings left as they are (a unit taken by another one, or units that cannot be computed). */
  bookingsLeft: number;
}

const DUPLICATE_KEY = 11000;
/** Ids of left bookings named in the log (the count is always logged). */
const LEFT_IDS_LOGGED = 20;

export const migrateSlotLength = async (
  now: Date = new Date()
): Promise<SlotLengthMigrationResult> => {
  const settingsCleared = (
    await BookingSettings.collection.updateMany(
      { slotMinutes: { $exists: true } },
      { $unset: { slotMinutes: "" } }
    )
  ).modifiedCount;

  let bookingsReunited = 0;
  let bookingsLeft = 0;
  const leftIds: string[] = [];
  const leave = (id: unknown) => {
    bookingsLeft++;
    if (leftIds.length < LEFT_IDS_LOGGED) leftIds.push(String(id));
  };
  const bookings = Appointments.collection.find(
    {
      source: APPOINTMENT_SOURCE.ONLINE,
      endsAt: { $gt: now },
    },
    { projection: { startsAt: 1, endsAt: 1, slots: 1, status: 1 } }
  );
  for await (const booking of bookings) {
    let units: Date[];
    try {
      units = occupiedSlotStarts(new Date(booking.startsAt), new Date(booking.endsAt));
    } catch (error) {
      if (!(error instanceof SlotInputError)) throw error;
      leave(booking._id);
      continue;
    }
    const stored = Array.isArray(booking.slots)
      ? booking.slots.map((unit: Date) => new Date(unit).getTime())
      : null;
    if (isDeepStrictEqual(stored, units.map((unit) => unit.getTime()))) continue;
    try {
      const { modifiedCount } = await Appointments.collection.updateOne(
        {
          _id: booking._id,
          source: APPOINTMENT_SOURCE.ONLINE,
          status: booking.status,
          startsAt: booking.startsAt,
          endsAt: booking.endsAt,
        },
        { $set: { slots: units } }
      );
      bookingsReunited += modifiedCount;
    } catch (error) {
      if ((error as { code?: unknown })?.code !== DUPLICATE_KEY) throw error;
      leave(booking._id);
    }
  }

  const message = `Slot length migration: slotMinutes removed from ${settingsCleared} booking settings; ${bookingsReunited} upcoming online bookings given 5-minute units, ${bookingsLeft} left as they are${
    bookingsLeft > 0
      ? ` (ids${bookingsLeft > leftIds.length ? `, first ${leftIds.length}` : ""}: ${leftIds.join(", ")})`
      : ""
  }`;
  if (bookingsLeft > 0) logger.warn(message);
  else logger.info(message);
  return { settingsCleared, bookingsReunited, bookingsLeft };
};
