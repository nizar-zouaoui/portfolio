import { Jsonified } from "@nizar-repo/shared-types/json";
import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";
import { FlattenMaps, HydratedDocument, Model, Types } from "mongoose";

import { CANCELLED_BY, PatientSnapshot } from "./bookings";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "../enums";

export interface IAppointment {
  /**
   * The medical history (patient file) the appointment belongs to. Set from
   * the path by POST /appointments/:medicalHistoryId; optional in the schema
   * because online bookings (a later step) may not have one yet.
   */
  medicalHistoryId?: string;
  startsAt: Date;
  endsAt: Date;
  status: APPOINTMENT_STATUS;
  source: APPOINTMENT_SOURCE;
  notes?: string;
  acts: {
    id: string;
    teeth?: string;
    /**
     * The act's name and price as they were when the act was put on the
     * appointment (build step 6b; online bookings since 5b). Written by the
     * API, never read from a request. Absent only on legacy entries whose act
     * no longer existed when they were backfilled; reads then fall back to
     * the act's current values when it exists.
     */
    name?: string;
    price?: number;
  }[];
  confirmedPrice: number;
  paymentStatus: PAYMENT_STATUS;
}

/** What a request may send to create an appointment. */
export type AppointmentCreateBody = Omit<
  IAppointment,
  "medicalHistoryId" | "source" | "endsAt" | "status"
> & {
  /** Defaults to `startsAt` + 30 minutes. */
  endsAt?: Date;
  /** Defaults to BOOKED for a future start, COMPLETED otherwise. */
  status?: APPOINTMENT_STATUS;
};

/**
 * What a request may send to change an appointment. When `startsAt` changes
 * and `endsAt` is not sent, the appointment keeps its duration.
 */
export type AppointmentUpdateBody = Partial<AppointmentCreateBody>;

export interface IAppointmentDocument extends IAppointment {
  /**
   * The practice that owns the appointment (always the practice of its medical history and of its acts) (a 24-hex id). Set by the API from the
   * caller's token on create; never read from a request and never changed.
   */
  practiceId: string;
  /**
   * The doctor (account id) the appointment is with: the caller's userId when
   * the practice creates it; never read from a request. Appointments made
   * before build step 5a have none, and block every doctor of the practice.
   */
  doctorId?: string;
  /*
   * Online bookings (source ONLINE, build step 5b). None of these is ever
   * written by a practice request.
   */
  /** The account that booked (the token's userId). */
  patientUserId?: string;
  /** The patient's details at booking time and the account's email. */
  patientSnapshot?: PatientSnapshot;
  /** The act the patient booked for. */
  reasonActId?: string;
  /** The patient's own short note for the practice. */
  patientNote?: string;
  /** Who cancelled it, and when. */
  cancelledBy?: CANCELLED_BY;
  cancelledAt?: Date;
  /**
   * The start of every 5-minute unit the appointment occupies; the unique
   * partial index { doctorId, slots } over BOOKED ONLINE appointments makes a
   * double booking impossible.
   */
  slots?: Date[];
  /**
   * The emails owed about this appointment and the reminder's state (email
   * step 4). Written only by the API, in the same write as the event that
   * makes a notice owed, and by its background job; never read from a
   * request and never answered (the path is not selected by default).
   */
  mail?: AppointmentMailState;
}

/** The kinds of notice an event can make owed (each one email). */
export enum APPOINTMENT_NOTICE {
  /** An online booking was made: to the patient. */
  BOOKED_PATIENT = "booked-patient",
  /** An online booking was made: to the doctor. */
  BOOKED_DOCTOR = "booked-doctor",
  /** An online booking was cancelled, by either side: to the patient. */
  CANCELLED_PATIENT = "cancelled-patient",
  /** The patient cancelled an online booking: to the doctor. */
  CANCELLED_DOCTOR = "cancelled-doctor",
  /** The practice moved an online booking to another start: to the patient. */
  MOVED_PATIENT = "moved-patient",
}

export interface AppointmentMailState {
  /** The notices owed and not yet handed to the notifications API. */
  owed?: APPOINTMENT_NOTICE[];
  /** When the owed notices may next be worked on; absent when none is owed. */
  dueAt?: Date;
  /** Raised by every event write, so the job never drops a notice made owed meanwhile. */
  version?: number;
  /** Failed queueing attempts in a row (the delay before the next one grows). */
  attempts?: number;
  /** The start whose reminder was handled (sent, or decided not to be sent). */
  reminderFor?: Date;
  /** When the reminder may be tried again after a failed queueing. */
  reminderRetryAt?: Date;
  /** The job instance working on the appointment, and until when. */
  leaseOwner?: string;
  leaseUntil?: Date;
}
export type HydratedAppointmentDocument =
  HydratedDocument<IAppointmentDocument>;
export type LeanAppointmentDocument = FlattenMaps<IAppointmentDocument> & {
  _id: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
};

/**
 * An appointment as the API's callers read it (JSON): the id and every date
 * (`startsAt`, `endsAt`, `cancelledAt`, `slots`, ...) are strings, the dates
 * ISO date-times.
 */
export type AppointmentJson = Jsonified<LeanAppointmentDocument>;

export type AppointmentModel = Model<LeanAppointmentDocument> &
  AppointmentsTypeStaticMethods;

export type AppointmentsTypeStaticMethods = {
  findPaginated: (
    this: AppointmentModel,
    patientId: string,
    args: PaginationQuery
  ) => Promise<PaginatedResult<LeanAppointmentDocument>>;
};
