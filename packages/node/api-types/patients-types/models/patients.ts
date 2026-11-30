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

/** Extra exact filters of a patient list. */
export type PatientListFilter = {
  /** Only the patients of these medical histories. */
  medicalHistoryIds?: string[];
};

export type PatientModel = Model<LeanPatientDocument> &
  PatientsTypeStaticMethods;

export type PatientsTypeStaticMethods = {
  findPaginated: (
    this: PatientModel,
    practiceId: string,
    args: PaginationQuery,
    filter?: PatientListFilter
  ) => Promise<PaginatedResult<LeanPatientDocument>>;
};

/** The details a match is looked for with (GET /patients/matches). */
export interface PatientMatchQuery {
  fullName?: string;
  /** "YYYY-MM-DD". */
  birthDate?: string;
  phoneNumber?: string;
  email?: string;
}

/** The fields of a candidate that matched the details asked. */
export type PatientMatchField = "fullName" | "birthDate" | "phoneNumber" | "email";

/** One of the practice's patients that plausibly is the person asked about. */
export interface PatientMatch {
  _id: string;
  fullName: string;
  /** ISO date-time (the stored birth date, midnight UTC). */
  birthDate: string;
  phoneNumber: string;
  email?: string;
  medicalHistoryId?: string;
  matchedFields: PatientMatchField[];
}
