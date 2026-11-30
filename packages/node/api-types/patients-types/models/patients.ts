import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";
import { FlattenMaps, HydratedDocument, Model, Types } from "mongoose";
export interface IPatient {
  fullName: string;
  birthDate: Date;
  phoneNumber: string;
  email?: string;
  medicalHistoryId: string;
}

export interface IPatientDocument extends IPatient {
  /**
   * The practice that owns the patient (a 24-hex id). Set by the API from the
   * caller's token on create; never read from a request and never changed.
   */
  practiceId: string;
}
export type HydratedPatientDocument = HydratedDocument<IPatientDocument>;
export type LeanPatientDocument = FlattenMaps<IPatientDocument> & {
  _id: Types.ObjectId;
};

export type PatientModel = Model<LeanPatientDocument> &
  PatientsTypeStaticMethods;

export type PatientsTypeStaticMethods = {
  findPaginated: (
    this: PatientModel,
    practiceId: string,
    args: PaginationQuery
  ) => Promise<PaginatedResult<LeanPatientDocument>>;
};
