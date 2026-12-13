/**
 * Online booking as the client sees it. The medical-histories API owns the
 * shapes (packages/node/api-types/medical-histories-types); this app does
 * not depend on that package, so they are restated here, and every answer is
 * copied through an allow-list before it reaches a page.
 *
 * Times: the API speaks UTC instants; pages show them in the PRACTICE's time
 * zone, named, with `Intl` only (no date library, no Temporal in browsers).
 */

import {
  formatDateTime as sharedFormatDateTime,
  formatDateWithWeekday,
  formatLongDay,
  formatTime as sharedFormatTime,
} from "@nizar-repo/ui/src/format";

/** One bookable act (a reason for the visit). */
export type BookableAct = { id: string; name: string; durationMinutes: number; price: number };

/**
 * GET /public/doctors/:doctorId/booking-info. There is no slot length: each
 * act's duration decides how long a booking lasts and the step between the
 * free times offered, so a day may show 09:00, 09:45, 10:30.
 */
export type BookingInfo = {
  timezone: string;
  horizonDays: number;
  acts: BookableAct[];
};

export type AppointmentStatus = "BOOKED" | "CANCELLED" | "COMPLETED" | "NO_SHOW";
export type PaymentStatus = "PENDING" | "PAID" | "FREE";

/** One of the account's appointments, as GET /bookings/mine answers it. */
export type PatientAppointment = {
  id: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  source: "ONLINE" | "PRACTICE";
  doctorId: string | null;
  acts: { name: string; price: number }[];
  confirmedPrice: number;
  paymentStatus: PaymentStatus;
  patientNote: string | null;
  cancelledBy: "PATIENT" | "PRACTICE" | null;
  cancelledAt: string | null;
  canCancel: boolean;
  cancelUntil: string | null;
  timezone: string;
  /**
   * True for an appointment the practice entered in its patient record,
   * visible because the practice linked the account to that record.
   */
  linkedRecord: boolean;
};

export type PatientAppointmentsPage = {
  items: PatientAppointment[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

/** POST /api/bookings answers 409 with this code when the profile lacks a field a booking needs. */
export const PROFILE_INCOMPLETE_CODE = "PROFILE_INCOMPLETE";
export const PROFILE_INCOMPLETE = {
  code: PROFILE_INCOMPLETE_CODE,
  message: "Complete your profile (name, birth date and phone number) to book.",
};

/** The patient's note: at most this many characters (the API's limit). */
export const PATIENT_NOTE_MAX = 500;
/** Days shown at once on the doctor page. */
export const WEEK_DAYS = 7;

const OBJECT_ID = /^[0-9a-f]{24}$/;
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const isObjectId = (value: unknown): value is string =>
  typeof value === "string" && OBJECT_ID.test(value);

/** A UTC instant as the API writes it ("2026-12-01T08:00:00.000Z"). */
export const isIsoInstant = (value: unknown): value is string =>
  typeof value === "string" && ISO_INSTANT.test(value) && !Number.isNaN(Date.parse(value));

const text = (value: unknown) => (typeof value === "string" ? value : "");
const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);
const nullableText = (value: unknown) => (typeof value === "string" ? value : null);

/** The booking information, allow-listed. */
export const toBookingInfo = (raw: unknown): BookingInfo => {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    timezone: text(source.timezone),
    horizonDays: number(source.horizonDays),
    acts: (Array.isArray(source.acts) ? source.acts : []).map((entry) => {
      const act = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
      return {
        id: text(act.id),
        name: text(act.name),
        durationMinutes: number(act.durationMinutes),
        price: number(act.price),
      };
    }),
  };
};

const STATUSES: AppointmentStatus[] = ["BOOKED", "CANCELLED", "COMPLETED", "NO_SHOW"];
const PAYMENTS: PaymentStatus[] = ["PENDING", "PAID", "FREE"];

/** One appointment, allow-listed (exactly the patient-safe keys). */
export const toPatientAppointment = (raw: unknown): PatientAppointment => {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const status = STATUSES.find((entry) => entry === source.status) ?? "BOOKED";
  const cancelledBy =
    source.cancelledBy === "PATIENT" || source.cancelledBy === "PRACTICE" ? source.cancelledBy : null;
  return {
    id: text(source.id),
    startsAt: text(source.startsAt),
    endsAt: text(source.endsAt),
    status,
    source: source.source === "PRACTICE" ? "PRACTICE" : "ONLINE",
    doctorId: nullableText(source.doctorId),
    acts: (Array.isArray(source.acts) ? source.acts : []).map((entry) => {
      const act = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
      return { name: text(act.name), price: number(act.price) };
    }),
    confirmedPrice: number(source.confirmedPrice),
    paymentStatus: PAYMENTS.find((entry) => entry === source.paymentStatus) ?? "PENDING",
    patientNote: nullableText(source.patientNote),
    cancelledBy,
    cancelledAt: nullableText(source.cancelledAt),
    canCancel: source.canCancel === true,
    cancelUntil: nullableText(source.cancelUntil),
    timezone: text(source.timezone),
    linkedRecord: source.linkedRecord === true,
  };
};

export const toPatientAppointmentsPage = (raw: unknown): PatientAppointmentsPage => {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    items: (Array.isArray(source.items) ? source.items : []).map(toPatientAppointment),
    totalCount: number(source.totalCount),
    totalPages: number(source.totalPages),
    currentPage: number(source.currentPage) || 1,
    hasNextPage: source.hasNextPage === true,
    hasPreviousPage: source.hasPreviousPage === true,
  };
};

/* ------------------------------------------------------------------ dates */

/** "YYYY-MM-DD" of `instant` in `timeZone`. */
export const localDate = (instant: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};

/** A local date `days` later (calendar arithmetic, no time zone involved). */
export const addDays = (date: string, days: number) => {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
};

/** Whole days from `from` to `to` (both "YYYY-MM-DD"). */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export const isLocalDate = (value: unknown): value is string =>
  typeof value === "string" && DATE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

/** "09:30": the clock time of an instant in the practice's zone (shared format). */
export const formatTime = (iso: string, timeZone: string) => sharedFormatTime(iso, timeZone);

/** "Tuesday 1 December": a local date (the shared long day wording, as in the calendar). */
export const formatDay = (date: string) => formatLongDay(date);

/** "Thu 17 Dec": the short form of a local date ("YYYY-MM-DD"), no time zone involved. */
export const formatShortDay = (date: string) =>
  formatDateWithWeekday(`${date}T12:00:00Z`, "UTC").split(" ").slice(0, 3).join(" ");

/** The parts of a local date for a day button: "Thu" and "17". */
export const dayParts = (date: string) => {
  const [weekday = "", day = ""] = formatShortDay(date).split(" ");
  return { weekday, day };
};

/**
 * The length of an appointment in words, from its start and end:
 * "30 minutes", "1 hour", "1 hour 30 minutes" (null when it cannot be told).
 */
export const durationLabel = (startsAt: string, endsAt: string) => {
  const minutes = Math.round((Date.parse(endsAt) - Date.parse(startsAt)) / 60_000);
  return Number.isFinite(minutes) && minutes > 0 ? minutesLabel(minutes) : null;
};

/** "Tue 1 Dec 2026, 09:30": an instant in the practice's zone (shared format). */
export const formatDateTime = (iso: string, timeZone: string) => sharedFormatDateTime(iso, timeZone);

/** "Africa/Tunis (GMT+1)": the zone's name and its offset at that instant. */
export const zoneLabel = (timeZone: string, at: Date = new Date()) => {
  try {
    const offset = new Intl.DateTimeFormat("en-GB", { timeZone, timeZoneName: "shortOffset" })
      .formatToParts(at)
      .find((part) => part.type === "timeZoneName")?.value;
    return offset ? `${timeZone} (${offset})` : timeZone;
  } catch {
    return timeZone;
  }
};

/** The free times grouped by local date in the practice's zone, in order. */
export const slotsByDay = (slots: string[], timeZone: string) => {
  const days = new Map<string, string[]>();
  for (const slot of slots) {
    const date = localDate(new Date(slot), timeZone);
    days.set(date, [...(days.get(date) ?? []), slot]);
  }
  return days;
};

/** "45 DT", "45.500 DT": a price in the app's one currency (shared format). */
export { formatPrice } from "@nizar-repo/ui/src/format";

/** "30 minutes", "1 hour", "2 hours", "1 hour 30 minutes": a duration as forms write it. */
export const minutesLabel = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} minutes`;
  const hourWords = `${hours} hour${hours === 1 ? "" : "s"}`;
  return rest === 0 ? hourWords : `${hourWords} ${rest} minutes`;
};

/* ------------------------------------------------------------- the choice */

/** What the visitor picked on the doctor page, carried in the address. */
export type BookingChoice = { slug: string; actId: string; at: string };

/** /book?doctor=&act=&at=: the confirmation step of a choice. */
export const bookHref = ({ slug, actId, at }: BookingChoice) =>
  `/book?${new URLSearchParams({ doctor: slug, act: actId, at }).toString()}`;

/** The doctor page with a choice pre-selected (?act=&at=). */
export const doctorChoiceHref = (slug: string, actId?: string, at?: string) => {
  const query = new URLSearchParams();
  if (actId) query.set("act", actId);
  if (at) query.set("at", at);
  const search = query.toString();
  return `/doctors/${encodeURIComponent(slug)}${search ? `?${search}` : ""}`;
};

type SearchParams = Record<string, string | string[] | undefined>;
const single = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : undefined;

/** The choice of a /book address, or null when any part is missing or malformed. */
export const parseBookingChoice = (params: SearchParams): BookingChoice | null => {
  const slug = single(params.doctor);
  const actId = single(params.act);
  const at = single(params.at);
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) return null;
  if (!isObjectId(actId) || !isIsoInstant(at)) return null;
  return { slug, actId, at: new Date(at).toISOString() };
};

/** The pre-selection of a doctor page (?act=&at=), each part kept only when well-formed. */
export const parseDoctorPreselection = (params: SearchParams) => {
  const actId = single(params.act);
  const at = single(params.at);
  return {
    actId: isObjectId(actId) ? actId : undefined,
    at: isIsoInstant(at) ? new Date(at).toISOString() : undefined,
  };
};

/** The shared status words of both apps (Booked, Completed, Cancelled, No-show). */
export { APPOINTMENT_STATUS_LABELS as STATUS_LABELS } from "@nizar-repo/ui/src/status";

export const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  PENDING: "To pay at the practice",
  PAID: "Paid",
  FREE: "Free",
};
