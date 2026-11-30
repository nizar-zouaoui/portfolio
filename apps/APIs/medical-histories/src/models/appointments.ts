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
  },
  { timestamps: true }
);

// A medical history's appointments, newest first (GET /medical-histories/:id).
appointmentsSchema.index({ medicalHistoryId: 1, startsAt: -1 });

const Appointments = model<LeanAppointmentDocument, AppointmentModel>(
  "Appointments",
  appointmentsSchema
);

export default Appointments;
