/**
 * The marks that make booking emails owed (email step 4, criteria C54, C55).
 *
 * Every event marks the notices it makes owed IN THE SAME WRITE as the event
 * itself (the booking insert, the cancel update, the move update), so a
 * notice can never be lost between two writes, and nothing in a request
 * waits for an email: the background job (jobs/bookingEmails) hands the owed
 * notices to the notifications API later, and is kicked after the write
 * without being awaited.
 *
 * - `mail.owed`: the notice kinds owed ($addToSet, so a repeat adds nothing);
 * - `mail.dueAt`: when the job may work on them (now, or a little later);
 * - `mail.version`: raised by every event write, so the job never drops a
 *   notice that was made owed while it was working;
 * - `mail.reminderFor`: set to the start when the appointment is created or
 *   moved INSIDE the reminder window: the patient was just told (the
 *   confirmation, the "moved" email, or in person at the practice), so no
 *   reminder is sent for that start.
 */
import { APPOINTMENT_NOTICE } from "@nizar-repo/medical-histories-types";
import { reminderWindowMs } from "config";
import { kickBookingEmails } from "jobs/bookingEmails/active";

/** Whether a start is already inside the reminder window at `now`. */
export const isInsideReminderWindow = (startsAt: Date, now: Date) =>
  startsAt.getTime() - now.getTime() <= reminderWindowMs();

/**
 * The `mail` of a new appointment: the notices it makes owed, due at
 * `dueAt`, and the reminder already handled when it starts inside the
 * window.
 */
export const newAppointmentMail = (
  owed: APPOINTMENT_NOTICE[],
  { startsAt, now, dueAt = now }: { startsAt: Date; now: Date; dueAt?: Date }
) => ({
  ...(owed.length > 0 && { owed, dueAt }),
  version: 1,
  ...(isInsideReminderWindow(startsAt, now) && { reminderFor: startsAt }),
});

/**
 * The update operators an event adds to its own write: `$set` and
 * `$addToSet` and `$inc` parts to merge with the event's. `reminderFor`:
 * the new start when the event moved the appointment inside the window.
 */
export const eventMailUpdate = (
  owed: APPOINTMENT_NOTICE[],
  { now, reminderFor }: { now: Date; reminderFor?: Date }
) => ({
  $set: {
    ...(owed.length > 0 && { "mail.dueAt": now }),
    ...(reminderFor && { "mail.reminderFor": reminderFor }),
  },
  ...(owed.length > 0 && { $addToSet: { "mail.owed": { $each: owed } } }),
  $inc: { "mail.version": 1 },
});

/** After the write: the job runs soon (never awaited, never fails the request). */
export const noticesWritten = () => {
  kickBookingEmails();
};
