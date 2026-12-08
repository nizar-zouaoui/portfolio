import { Jsonified } from "@nizar-repo/shared-types/json";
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
  /**
   * An archived patient (DELETE /patients/:id archives, POST
   * /patients/:id/restore restores; build step 6b) is left out of the default
   * list and of the match suggestions; its medical history, appointments and
   * account link are untouched. The identity (name, birth date, phone) is
   * unique among the practice's patients that are not archived.
   */
  archived?: boolean;
  /** When it was archived (absent while it is not). */
  archivedAt?: Date;
}
export type HydratedPatientDocument = HydratedDocument<IPatientDocument>;
export type LeanPatientDocument = FlattenMaps<IPatientDocument> & {
  _id: Types.ObjectId;
};

/**
 * A patient as the API's callers read it (JSON): the id, `birthDate` and
 * `archivedAt` are strings (ISO date-times for the dates).
 */
export type PatientJson = Jsonified<LeanPatientDocument>;

/** Extra exact filters of a patient list. */
export type PatientListFilter = {
  /**
   * Only the patients of these medical histories, archived ones included
   * unless `archived` is given too.
   */
  medicalHistoryIds?: string[];
  /**
   * true: only archived patients; false: only active ones. Not given: the
   * active ones, or every one for a `medicalHistoryIds` lookup.
   */
  archived?: boolean;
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
