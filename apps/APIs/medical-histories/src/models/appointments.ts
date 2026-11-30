import {
  AppointmentModel,
  LeanAppointmentDocument,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { model, Schema } from "mongoose";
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

const Appointments = model<LeanAppointmentDocument, AppointmentModel>(
  "Appointments",
  appointmentsSchema
);

export default Appointments;
