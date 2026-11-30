import {
  AvailabilityRulesModel,
  LeanAvailabilityRulesDocument,
} from "@nizar-repo/medical-histories-types";
import { model, Schema } from "mongoose";

const ruleSchema = new Schema(
  {
    weekday: { type: Number, required: true, min: 0, max: 6 },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
  },
  { _id: false }
);

/**
 * A doctor's whole week of working hours in ONE document (`doctorId`
 * unique), so PUT /availability/mine replaces it in a single write: a reader
 * never sees half a week, and an invalid list changes nothing. `practiceId`
 * is the practice of the doctor's token at the last save; the public routes
 * find the doctor's practice here.
 */
const availabilityRulesSchema = new Schema<
  LeanAvailabilityRulesDocument,
  AvailabilityRulesModel
>(
  {
    practiceId: { type: String, required: true },
    doctorId: { type: String, required: true },
    rules: { type: [ruleSchema], default: [] },
  },
  { timestamps: true }
);

availabilityRulesSchema.index({ doctorId: 1 }, { unique: true });
/** The slotMinutes check reads every week of a practice. */
availabilityRulesSchema.index({ practiceId: 1 });

const AvailabilityRules = model<LeanAvailabilityRulesDocument, AvailabilityRulesModel>(
  "AvailabilityRules",
  availabilityRulesSchema,
  "availabilityrules"
);

export default AvailabilityRules;
