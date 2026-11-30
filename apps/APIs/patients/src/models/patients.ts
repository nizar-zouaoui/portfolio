import {
  LeanPatientDocument,
  PatientModel,
  PatientsTypeStaticMethods,
} from "@nizar-repo/patients-types";
import { emptyPage } from "@nizar-repo/shared-types/pagination";
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";
import {
  DEFAULT_PAGINATION_LIMITS,
  ValidPaginationQuery,
} from "@nizar-repo/shared-types/validation";
import { model, Schema } from "mongoose";

import getPaginationPipeline from "helpers/findPaginated";

const patientsSchema = new Schema<LeanPatientDocument, PatientModel>(
  {
    fullName: { type: String, required: true },
    phoneNumber: { type: String, required: true },
    birthDate: { type: Date, required: true },
    email: { type: String },
    medicalHistoryId: {
      type: String,
      required: false,
    },
    // The owning practice, from the caller's token; never from a request.
    // Indexed through the identity index below (practiceId comes first).
    practiceId: { type: String, required: true },
  },
  { timestamps: true }
);

/**
 * One patient identity per practice: the same person may be a patient of two
 * practices. Replaces PATIENT_IDENTITY_INDEX_BEFORE_PRACTICES (dropped by the
 * start-up migration, helpers/migratePractice.ts).
 */
export const PATIENT_IDENTITY_INDEX = {
  practiceId: 1,
  fullName: 1,
  birthDate: 1,
  phoneNumber: 1,
} as const;
export const PATIENT_IDENTITY_INDEX_BEFORE_PRACTICES = {
  fullName: 1,
  birthDate: 1,
  phoneNumber: 1,
} as const;

patientsSchema.index(PATIENT_IDENTITY_INDEX, { unique: true });

const findPaginatedPatients: PatientsTypeStaticMethods["findPaginated"] =
  async function (this: PatientModel, practiceId, query, filter = {}) {
    const validQuery: ValidPaginationQuery = {
      ...query,
      page: query.page ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_PAGE,
      limit: query.limit ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_LIMIT,
    };

    const [paginatedResult] = await this.aggregate<
      PaginatedResult<LeanPatientDocument>
    >(getPaginationPipeline(practiceId, validQuery, filter));

    return paginatedResult ?? emptyPage(validQuery.page);
  };
patientsSchema.static("findPaginated", findPaginatedPatients);

const Patients = model<LeanPatientDocument, PatientModel>(
  "Patients",
  patientsSchema
);

export default Patients;
