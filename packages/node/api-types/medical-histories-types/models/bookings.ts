/**
 * Online booking by patients (build step 5b): what a signed-in account sends
 * to book, what it sees of its own appointments, and what the practice sees
 * of its online bookings.
 */
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";

import { APPOINTMENT_SOURCE, APPOINTMENT_STATUS, PAYMENT_STATUS } from "../enums";

/** Who cancelled an appointment. */
export enum CANCELLED_BY {
  PATIENT = "PATIENT",
  PRACTICE = "PRACTICE",
}

export const ONLINE_BOOKING_LIMITS = {
  /** At most this many upcoming BOOKED online bookings per account. */
  MAX_UPCOMING_PER_ACCOUNT: 5,
  /**
   * At most this many online bookings made by one account in any 24 hours,
   * counted whatever became of them (cancelled ones included).
   */
  MAX_MADE_PER_DAY_PER_ACCOUNT: 10,
  /** The patient's note, in characters once trimmed. */
  PATIENT_NOTE_MAX: 500,
  /** Page size of the booking lists: default and maximum. */
  LIST_DEFAULT_LIMIT: 10,
  LIST_MAX_LIMIT: 50,
} as const;

/** The patient details of a booking, copied onto the appointment. */
export interface PatientDetails {
  fullName: string;
  /** "YYYY-MM-DD". */
  birthDate: string;
  phoneNumber: string;
}

/** What the appointment keeps of the patient: the details and the account's email. */
export interface PatientSnapshot extends PatientDetails {
  email: string;
}

/** POST /bookings. */
export interface BookingBody {
  doctorId: string;
  actId: string;
  /** One of the free start times (an ISO date-time). */
  startsAt: string;
  patient: PatientDetails;
  /** Optional short plain text for the practice. */
  patientNote?: string;
}

/**
 * One appointment as its patient sees it (POST /bookings, GET
 * /bookings/mine, POST /bookings/:id/cancel). Built from an explicit
 * allow-list: exactly these keys, never the doctor's notes, the practice id,
 * the medical history, the patient snapshot or act ids.
 */
export interface PatientAppointment {
  id: string;
  startsAt: string;
  endsAt: string;
  status: APPOINTMENT_STATUS;
  source: APPOINTMENT_SOURCE;
  doctorId: string | null;
  acts: { name: string; price: number }[];
  confirmedPrice: number;
  paymentStatus: PAYMENT_STATUS;
  patientNote: string | null;
  cancelledBy: CANCELLED_BY | null;
  cancelledAt: string | null;
  /** Whether the patient may still cancel it online now. */
  canCancel: boolean;
  /** The last instant the patient may cancel online (null when not BOOKED). */
  cancelUntil: string | null;
  /** The practice's time zone, to show the times as the practice does. */
  timezone: string;
  /**
   * True when the appointment is visible only because the practice linked
   * the account to its patient record (an appointment the practice entered):
   * removing the link removes it from the list. False for the account's own
   * online bookings, which stay visible.
   */
  linkedRecord: boolean;
}

/** The keys of a PatientAppointment, sorted. */
export const PATIENT_APPOINTMENT_KEYS = [
  "acts",
  "canCancel",
  "cancelUntil",
  "cancelledAt",
  "cancelledBy",
  "confirmedPrice",
  "doctorId",
  "endsAt",
  "id",
  "linkedRecord",
  "patientNote",
  "paymentStatus",
  "source",
  "startsAt",
  "status",
  "timezone",
] as const;

export type PatientAppointmentsPage = PaginatedResult<PatientAppointment>;

/** One online booking as the practice sees it (GET /appointments/online). */
export interface PracticeOnlineAppointment {
  _id: string;
  startsAt: string;
  endsAt: string;
  status: APPOINTMENT_STATUS;
  source: APPOINTMENT_SOURCE;
  doctorId?: string;
  reasonActId?: string;
  acts: { id: string; name?: string; price?: number; teeth?: string }[];
  confirmedPrice: number;
  paymentStatus: PAYMENT_STATUS;
  patientSnapshot?: PatientSnapshot;
  patientNote?: string;
  notes?: string;
  cancelledBy?: CANCELLED_BY;
  cancelledAt?: string;
  createdAt?: string;
  /** The medical history (patient record) the booking is in, when it is in one. */
  medicalHistoryId?: string;
  /**
   * Whether the booking sits in a medical history that is linked to the
   * account that booked it.
   */
  linked: boolean;
}

/** POST /appointments/:id/link. */
export interface LinkBookingBody {
  medicalHistoryId: string;
}

/** The answer of POST /appointments/:id/link. */
export interface LinkBookingResult {
  medicalHistoryId: string;
  linkedAt: string;
  /** Online bookings of the account given this medical history by this call. */
  attachedAppointments: number;
}

/**
 * The answer of DELETE /medical-histories/:id/link and POST
 * /bookings/:id/unlink, read after the write: whether a link exists now.
 */
export interface UnlinkResult {
  linked: boolean;
}

export type PracticeOnlineAppointmentsPage = PaginatedResult<PracticeOnlineAppointment>;
