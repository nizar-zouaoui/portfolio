import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";
import { FlattenMaps, HydratedDocument, Model, Types } from "mongoose";

/**
 * A medical history is the patient file its appointments point to (each
 * appointment stores `medicalHistoryId`). It holds no field of its own yet.
 */
export type IMedicalHistory = Record<never, never>;
export interface IMedicalHistoryDocument extends IMedicalHistory {}
export type HydratedMedicalHistoryDocument =
  HydratedDocument<IMedicalHistoryDocument>;
export type LeanMedicalHistoryDocument =
  FlattenMaps<IMedicalHistoryDocument> & {
    _id: Types.ObjectId;
  };

export type MedicalHistoryModel = Model<LeanMedicalHistoryDocument> &
  MedicalHistoriesTypeStaticMethods;

export type MedicalHistoriesTypeStaticMethods = {
  findPaginated: (
    this: MedicalHistoryModel,
    args: PaginationQuery
  ) => Promise<PaginatedResult<LeanMedicalHistoryDocument>>;
};
