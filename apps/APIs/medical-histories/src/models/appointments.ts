import {
  APPOINTMENT_NOTICE,
  AppointmentMailState,
  AppointmentModel,
  LeanAppointmentDocument,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { CANCELLED_BY } from "@nizar-repo/medical-histories-types/models/bookings";
import { model, Schema } from "mongoose";

/** See AppointmentMailState (medical-histories-types). */
const appointmentMailSchema = new Schema<AppointmentMailState>(
  {
    owed: {
      type: [{ type: String, enum: Object.values(APPOINTMENT_NOTICE) }],
      default: undefined,
    },
    dueAt: { type: Date, required: false },
    version: { type: Number, required: false },
    attempts: { type: Number, required: false },
    reminderFor: { type: Date, required: false },
    reminderRetryAt: { type: Date, required: false },
    leaseOwner: { type: String, required: false },
    leaseUntil: { type: Date, required: false },
  },
  { _id: false }
);

export const appointmentsSchema = new Schema<
  LeanAppointmentDocument,
  AppointmentModel
>(
  {
    // Not required: online bookings (a later step) may not have one yet.
    // POST /appointments/:medicalHistoryId always sets it from the path.
    medicalHistoryId: {
      type: String,
      required: false,
    },
    acts: [
      {
        id: {
          type: String,
          required: true,
        },
        teeth: {
          type: String,
          required: false,
        },
        // Copied from the act at booking time (online bookings), so the
        // patient's view does not change when the practice edits its acts.
        name: { type: String, required: false },
        price: { type: Number, required: false },
      },
    ],
    confirmedPrice: {
      type: Number,
      required: true,
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(APPOINTMENT_STATUS),
      required: true,
    },
    source: {
      type: String,
      enum: Object.values(APPOINTMENT_SOURCE),
      required: true,
    },
    notes: {
      type: String,
      required: false,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
    },
    // The owning practice (always the practice of the medical history and of
    // the acts), from the caller's token; never from a request.
    practiceId: { type: String, required: true },
    // The doctor (account id) the appointment is with: the caller's userId on
    // the practice routes, never read from a body. Missing on appointments
    // made before build step 5a; those block every doctor of the practice.
    doctorId: { type: String, required: false },
    // Online bookings (source ONLINE, POST /bookings). Never written by a
    // practice request (services/appointments WRITABLE_APPOINTMENT_FIELDS).
    patientUserId: { type: String, required: false },
    patientSnapshot: {
      type: new Schema(
        {
          fullName: { type: String, required: true },
          birthDate: { type: String, required: true },
          phoneNumber: { type: String, required: true },
          email: { type: String, required: true },
        },
        { _id: false }
      ),
      required: false,
    },
    reasonActId: { type: String, required: false },
    patientNote: { type: String, required: false },
    cancelledBy: {
      type: String,
      enum: Object.values(CANCELLED_BY),
      required: false,
    },
    cancelledAt: { type: Date, required: false },
    // The start of every 5-minute unit the appointment occupies (online
    // bookings only); see ONLINE_BOOKING_SLOTS_INDEX.
    slots: { type: [Date], default: undefined },
    // The emails owed about the appointment and the reminder's state (email
    // step 4, services/bookingNotices and jobs/bookingEmails). Never written
    // from a request, never answered: not selected unless asked for
    // ("+mail"), and left out of the history pipeline.
    mail: { type: appointmentMailSchema, required: false, select: false },
  },
  { timestamps: true }
);

/**
 * A medical history's appointments in a practice, newest first (GET
 * /medical-histories/:id matches both fields). Replaces
 * APPOINTMENT_HISTORY_INDEX_BEFORE_PRACTICES, which the start-up migration
 * drops (helpers/migratePractice.ts).
 */
export const APPOINTMENT_HISTORY_INDEX = {
  practiceId: 1,
  medicalHistoryId: 1,
  startsAt: -1,
} as const;
export const APPOINTMENT_HISTORY_INDEX_BEFORE_PRACTICES = {
  medicalHistoryId: 1,
  startsAt: -1,
} as const;

appointmentsSchema.index(APPOINTMENT_HISTORY_INDEX);

/**
 * The free-slot query: the BOOKED appointments of a practice that start
 * before the end of the asked range (and end after its start).
 */
export const APPOINTMENT_SLOT_INDEX = {
  practiceId: 1,
  status: 1,
  startsAt: 1,
} as const;

appointmentsSchema.index(APPOINTMENT_SLOT_INDEX);

/**
 * The calendar query (services/calendar): the appointments of a practice that
 * end after the start of the asked range. A practice-made appointment has no
 * maximum length, so no lower bound on `startsAt` is safe; a lower bound on
 * `endsAt` is, and keeps a practice's old appointments out of the scan.
 */
export const APPOINTMENT_END_INDEX = { practiceId: 1, endsAt: 1 } as const;

appointmentsSchema.index(APPOINTMENT_END_INDEX);

/**
 * No double booking, without transactions (a standalone MongoDB): a unique
 * index on (doctor, 5-minute unit) over the BOOKED ONLINE appointments only.
 * Two online bookings of one doctor that share a unit cannot both be BOOKED;
 * the second insert (or move, or re-booking) fails with a duplicate key.
 * A cancelled booking leaves the index, so its units are free again.
 * Practice-entered appointments are not in it: they are checked when a
 * booking is made, but may themselves overlap anything (A24).
 *
 * Created by the start-up migration (helpers/migrateBookingIndex.ts) and
 * declared here with the same name and options for autoIndex.
 */
export const ONLINE_BOOKING_SLOTS_INDEX = { doctorId: 1, slots: 1 } as const;
export const ONLINE_BOOKING_SLOTS_INDEX_OPTIONS = {
  name: "online_booking_slots_unique",
  unique: true,
  partialFilterExpression: {
    status: APPOINTMENT_STATUS.BOOKED,
    source: APPOINTMENT_SOURCE.ONLINE,
  },
};

appointmentsSchema.index(ONLINE_BOOKING_SLOTS_INDEX, ONLINE_BOOKING_SLOTS_INDEX_OPTIONS);

/** GET /bookings/mine and the per-account limit. */
export const PATIENT_APPOINTMENTS_INDEX = { patientUserId: 1, startsAt: 1 } as const;
appointmentsSchema.index(PATIENT_APPOINTMENTS_INDEX, {
  partialFilterExpression: { patientUserId: { $exists: true } },
});

/** GET /appointments/online. */
export const PRACTICE_ONLINE_INDEX = { practiceId: 1, source: 1, startsAt: 1 } as const;
appointmentsSchema.index(PRACTICE_ONLINE_INDEX);

/**
 * The booking emails job (jobs/bookingEmails): appointments with owed
 * notices that are due (sparse: only those that owe one carry `dueAt`).
 */
export const APPOINTMENT_NOTICES_DUE_INDEX = { "mail.dueAt": 1 } as const;
appointmentsSchema.index(APPOINTMENT_NOTICES_DUE_INDEX, { sparse: true });

/** The reminder pass: BOOKED appointments of every practice by start. */
export const APPOINTMENT_REMINDER_INDEX = { status: 1, startsAt: 1 } as const;
appointmentsSchema.index(APPOINTMENT_REMINDER_INDEX);

const Appointments = model<LeanAppointmentDocument, AppointmentModel>(
  "Appointments",
  appointmentsSchema
);

export default Appointments;
