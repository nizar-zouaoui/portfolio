/**
 * What the booking emails share (email step 4): the start of an appointment
 * as an instant plus the practice's time zone in the data, formatted here and
 * only here, and the pages the emails point to (no token in any of them).
 */
import type { ParamSchema } from "express-validator";

import type { DetailRow } from "../parts";
import type { RenderContext } from "../registry";

/** The patient's appointments page in the client (signed in). */
export const PATIENT_APPOINTMENTS_PATH = "/appointments";
/** The practice's online bookings in the dashboard (signed in). */
export const PRACTICE_BOOKINGS_PATH = "/dashboard/online-bookings";

/** An instant in UTC as the medical-histories API writes it: 2026-12-02T09:30:00.000Z. */
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/;

export const startsAtField: ParamSchema = {
  isString: { bail: true },
  matches: { options: INSTANT, bail: true },
  custom: {
    // 2026-02-30 matches the pattern but is no real date.
    options: (value: string) =>
      !Number.isNaN(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 19) === value.slice(0, 19),
    errorMessage: "Not a real date and time",
  },
};

let timeZones: Set<string> | undefined;
/** Whether `name` is an IANA time zone of the platform's list (as the medical-histories API checks it). */
export const isSupportedTimeZone = (name: unknown): name is string => {
  timeZones ??= new Set(Intl.supportedValuesOf("timeZone"));
  return typeof name === "string" && timeZones.has(name);
};

export const timeZoneField: ParamSchema = {
  isString: { bail: true },
  isLength: { options: { min: 1, max: 64 }, bail: true },
  custom: { options: (value: string) => isSupportedTimeZone(value), errorMessage: "Unknown time zone" },
};

/** One line of text: no control character, no line or paragraph separator. */
// eslint-disable-next-line no-control-regex -- control characters are exactly what is refused
const ONE_LINE = /^[^\u0000-\u001f\u007f-\u009f\u2028\u2029]+$/;

/**
 * The patient's name as the practice knows it from the booking: one line of
 * text, no control character (the plain-text part prints it as it is, so a
 * line break could add fake lines there).
 */
export const patientNameField: ParamSchema = {
  isString: { bail: true },
  trim: true,
  isLength: { options: { min: 1, max: 200 }, bail: true },
  matches: { options: ONE_LINE, errorMessage: "One line of text" },
};

/** Who cancelled: the patient or the practice. */
export const cancelledByField: ParamSchema = {
  isIn: { options: [["patient", "practice"]] },
};

export type AppointmentTime = { startsAt: string; timeZone: string };

/** The longest practice or doctor name an email takes. */
export const NAME_MAX_LENGTH = 120;

/**
 * An optional name (the practice's, or the doctor's as its public profile
 * shows it): one line of text, no control character, 1 to NAME_MAX_LENGTH
 * characters. Escaped in HTML like every value.
 */
export const optionalNameField: ParamSchema = {
  optional: true,
  isString: { bail: true },
  isLength: { options: { min: 1, max: NAME_MAX_LENGTH }, bail: true },
  matches: { options: ONE_LINE, errorMessage: "One line of text" },
};

/** The names the patient's emails may carry. */
export type AppointmentNames = { doctorName?: string; practiceName?: string };

/**
 * " with Dr. Amira Ben Salah at Clinique du Lac", " with Dr. Amira Ben
 * Salah", " at Clinique du Lac", or nothing: the part of a sentence that
 * says with whom and where, only with the names that are known.
 */
export const withWhom = ({ doctorName, practiceName }: AppointmentNames) =>
  `${doctorName ? ` with ${doctorName}` : ""}${practiceName ? ` at ${practiceName}` : ""}`;

/**
 * The local date and time of the instant in the practice's time zone, in two
 * parts: the day ("Wednesday 2 December 2026") and the time on a 24-hour
 * clock with the zone named and its offset at that instant ("10:30
 * (Africa/Tunis time, GMT+1)", so the hour a clock repeats when daylight
 * saving ends is never ambiguous). Built from the parts, so it never depends
 * on a locale's punctuation.
 */
export const formatAppointmentParts = ({ startsAt, timeZone }: AppointmentTime) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZoneName: "shortOffset",
    })
      .formatToParts(new Date(startsAt))
      .map((part) => [part.type, part.value])
  );
  return {
    day: `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}`,
    time: `${parts.hour}:${parts.minute} (${timeZone} time, ${parts.timeZoneName})`,
  };
};

/** "Wednesday 2 December 2026 at 10:30 (Africa/Tunis time, GMT+1)": the day and the time in one line (subjects, plain text). */
export const formatAppointmentTime = (when: AppointmentTime) => {
  const { day, time } = formatAppointmentParts(when);
  return `${day} at ${time}`;
};

/**
 * The detail list of a patient's appointment email: When (the day, and the
 * time under it), then With and Where for the names that are known.
 */
export const appointmentDetails = (data: AppointmentTime & AppointmentNames): DetailRow[] => {
  const { day, time } = formatAppointmentParts(data);
  return [
    { label: "When", value: day, sub: time, big: true },
    ...(data.doctorName ? [{ label: "With", value: data.doctorName }] : []),
    ...(data.practiceName ? [{ label: "Where", value: data.practiceName }] : []),
  ];
};

export const patientAppointmentsLink = ({ link }: RenderContext) => link(PATIENT_APPOINTMENTS_PATH);
export const practiceBookingsLink = ({ link }: RenderContext) => link(PRACTICE_BOOKINGS_PATH);
