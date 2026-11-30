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
   * The start of every slot-grid unit the appointment occupies; the unique
   * partial index { doctorId, slots } over BOOKED ONLINE appointments makes a
   * double booking impossible.
   */
  slots?: Date[];
}
export type HydratedAppointmentDocument =
  HydratedDocument<IAppointmentDocument>;
export type LeanAppointmentDocument = FlattenMaps<IAppointmentDocument> & {
  _id: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
};

export type AppointmentModel = Model<LeanAppointmentDocument> &
  AppointmentsTypeStaticMethods;

export type AppointmentsTypeStaticMethods = {
  findPaginated: (
    this: AppointmentModel,
    patientId: string,
    args: PaginationQuery
  ) => Promise<PaginatedResult<LeanAppointmentDocument>>;
};
