/**
 * The practice's calendar (GET /appointments/calendar): every appointment of
 * one practice that overlaps [from, to), whatever its source or status.
 *
 * The practice is always the caller's (from the verified token); nothing in
 * the request can name another one. Each answer is built from an explicit
 * allow-list (CALENDAR_APPOINTMENT_KEYS): never the doctor's notes, prices,
 * payment, the booking's birth date, phone or email, the account, the slot
 * units or the mail state.
 */
import {
  CALENDAR_LIMITS,
  CalendarAppointment,
  CalendarAppointments,
} from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_SOURCE, APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import Appointments from "models/appointments";
import { Types } from "mongoose";

import { StoredActEntry, withLegacyActValues } from "helpers/actSnapshots";

/** The stored fields the calendar reads (and nothing else is read). */
const CALENDAR_PROJECTION = {
  startsAt: 1,
  endsAt: 1,
  status: 1,
  source: 1,
  doctorId: 1,
  medicalHistoryId: 1,
  acts: 1,
  "patientSnapshot.fullName": 1,
  patientNote: 1,
} as const;

type Stored = {
  _id: Types.ObjectId;
  startsAt: Date;
  endsAt: Date;
  status: APPOINTMENT_STATUS;
  source: APPOINTMENT_SOURCE;
  doctorId?: string;
  medicalHistoryId?: string;
  acts?: StoredActEntry[];
  patientSnapshot?: { fullName?: string };
  patientNote?: string;
};

const textOrNull = (value: unknown) => (typeof value === "string" && value !== "" ? value : null);

/** One stored appointment as the calendar shows it: exactly CALENDAR_APPOINTMENT_KEYS. */
export const toCalendarAppointment = (stored: Stored): CalendarAppointment => {
  const online = stored.source === APPOINTMENT_SOURCE.ONLINE;
  return {
    _id: stored._id.toString(),
    startsAt: new Date(stored.startsAt).toISOString(),
    endsAt: new Date(stored.endsAt).toISOString(),
    status: stored.status,
    source: stored.source,
    doctorId: textOrNull(stored.doctorId),
    medicalHistoryId: textOrNull(stored.medicalHistoryId),
    acts: (stored.acts ?? []).map((entry) => ({
      id: String(entry.id),
      name: textOrNull(entry.name),
    })),
    patientName: online ? textOrNull(stored.patientSnapshot?.fullName) : null,
    patientNote: online ? textOrNull(stored.patientNote) : null,
  };
};

/**
 * The appointments of `practiceId` that overlap [from, to) (start before
 * `to`, end after `from`), by start, at most CALENDAR_LIMITS.ITEMS_MAX.
 *
 * Only `endsAt` can bound the scan from below: a practice-made appointment
 * has no maximum length (an online one is at most 50 hours), so a lower bound
 * on `startsAt` such as `from` minus a longest duration could drop a real
 * appointment. APPOINTMENT_END_INDEX (practiceId, endsAt) serves `endsAt >
 * from`, so years of past appointments are not read.
 */
export const calendarFilter = (practiceId: string, from: Date, to: Date) => ({
  practiceId,
  startsAt: { $lt: to },
  endsAt: { $gt: from },
});

export const getPracticeCalendar = async (
  practiceId: string,
  from: Date,
  to: Date
): Promise<CalendarAppointments> => {
  const stored = await Appointments.find(calendarFilter(practiceId, from, to), CALENDAR_PROJECTION)
    .sort({ startsAt: 1, _id: 1 })
    .limit(CALENDAR_LIMITS.ITEMS_MAX + 1)
    .lean<Stored[]>();
  const truncated = stored.length > CALENDAR_LIMITS.ITEMS_MAX;
  const kept = stored.slice(0, CALENDAR_LIMITS.ITEMS_MAX);
  // Stored act names; the current ones (of this practice only) for legacy entries.
  const withActs = await withLegacyActValues(
    kept.map((item) => ({ ...item, practiceId, acts: item.acts ?? [] }))
  );
  return {
    from: from.toISOString(),
    to: to.toISOString(),
    items: withActs.map(toCalendarAppointment),
    truncated,
  };
};
