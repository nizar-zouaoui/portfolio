import {
  LeanMedicalHistoryDocument,
  MedicalHistoryModel,
} from "@nizar-repo/medical-histories-types";
import { model, Schema } from "mongoose";

/**
 * The patient file. Its appointments point to it (`appointments.medicalHistoryId`);
 * it keeps no list of them. It belongs to one practice (`practiceId`, from the
 * caller's token: the patients API's service token carries the practice of the
 * user who created the patient). Always read by `_id` and `practiceId`, so the
 * `_id` index serves it.
 */
const medicalHistoriesSchema = new Schema<
  LeanMedicalHistoryDocument,
  MedicalHistoryModel
>({ practiceId: { type: String, required: true } }, { timestamps: true });

const MedicalHistories = model<LeanMedicalHistoryDocument, MedicalHistoryModel>(
  "MedicalHistories",
  medicalHistoriesSchema
);

export default MedicalHistories;
