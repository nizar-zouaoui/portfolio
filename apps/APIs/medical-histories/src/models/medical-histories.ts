import {
  LeanMedicalHistoryDocument,
  MedicalHistoryModel,
} from "@nizar-repo/medical-histories-types";
import { model, Schema } from "mongoose";

/**
 * The patient file. Its appointments point to it (`appointments.medicalHistoryId`);
 * it keeps no list of them.
 */
const medicalHistoriesSchema = new Schema<
  LeanMedicalHistoryDocument,
  MedicalHistoryModel
>({}, { timestamps: true });

const MedicalHistories = model<LeanMedicalHistoryDocument, MedicalHistoryModel>(
  "MedicalHistories",
  medicalHistoriesSchema
);

export default MedicalHistories;
