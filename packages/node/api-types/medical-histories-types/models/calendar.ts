/**
 * The practice's calendar (GET /appointments/calendar): every appointment of
 * the caller's practice between two instants, online bookings and the
 * appointments the practice entered, with only what the dashboard's Calendar
 * page shows and the ids its links need.
 */
import { APPOINTMENT_SOURCE, APPOINTMENT_STATUS } from "../enums";

export const CALENDAR_LIMITS = {
  /** The asked range spans at most this many days (six weeks). */
  RANGE_DAYS_MAX: 42,
  /** At most this many appointments in one answer (`truncated` says when more exist). */
  ITEMS_MAX: 2000,
} as const;

/** One appointment as the calendar shows it. Exactly CALENDAR_APPOINTMENT_KEYS. */
export interface CalendarAppointment {
  _id: string;
  startsAt: string;
  endsAt: string;
  status: APPOINTMENT_STATUS;
  source: APPOINTMENT_SOURCE;
  /** The doctor (account id) it is with, when known. */
  doctorId: string | null;
  /** The patient record it is in, when it is in one (the links need it). */
  medicalHistoryId: string | null;
  /** The acts by name (the name stored on the appointment). */
  acts: { id: string; name: string | null }[];
  /** An online booking: the patient's name from the booking. Null otherwise. */
  patientName: string | null;
  /** An online booking: the patient's note. Null otherwise. */
  patientNote: string | null;
}

/** The keys of a CalendarAppointment, sorted. */
export const CALENDAR_APPOINTMENT_KEYS = [
  "_id",
  "acts",
  "doctorId",
  "endsAt",
  "medicalHistoryId",
  "patientName",
  "patientNote",
  "source",
  "startsAt",
  "status",
] as const;

/** GET /appointments/calendar. */
export interface CalendarQuery {
  /** An ISO date-time with a zone: the range's first instant (included). */
  from: string;
  /** An ISO date-time with a zone: the range's end (excluded), after `from`. */
  to: string;
}

/** The answer of GET /appointments/calendar. */
export interface CalendarAppointments {
  from: string;
  to: string;
  /** Every appointment that overlaps [from, to), by start. */
  items: CalendarAppointment[];
  /** True when more than CALENDAR_LIMITS.ITEMS_MAX appointments overlap the range. */
  truncated: boolean;
}
