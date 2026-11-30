import {
  AvailabilityExceptionModel,
  LeanAvailabilityExceptionDocument,
} from "@nizar-repo/medical-histories-types";
import { model, Schema } from "mongoose";

/** A doctor's closed period: local dates "YYYY-MM-DD", both included. */
const availabilityExceptionsSchema = new Schema<
  LeanAvailabilityExceptionDocument,
  AvailabilityExceptionModel
>(
  {
    practiceId: { type: String, required: true },
    doctorId: { type: String, required: true },
    fromDate: { type: String, required: true },
    toDate: { type: String, required: true },
    reason: { type: String, required: false, trim: true },
  },
  { timestamps: true }
);

/** The doctor's periods that end on or after a date (the slots and the list). */
availabilityExceptionsSchema.index({ practiceId: 1, doctorId: 1, toDate: 1 });

const AvailabilityExceptions = model<
  LeanAvailabilityExceptionDocument,
  AvailabilityExceptionModel
>("AvailabilityExceptions", availabilityExceptionsSchema, "availabilityexceptions");

export default AvailabilityExceptions;
