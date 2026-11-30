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
    // Archived instead of deleted (build step 6b): never from a request body;
    // only DELETE /patients/:id and POST /patients/:id/restore change it.
    archived: { type: Boolean, required: true, default: false },
    archivedAt: { type: Date, required: false },
  },
  { timestamps: true }
);

/**
 * One ACTIVE patient identity per practice: the same person may be a patient
 * of two practices, and an archived patient does not stop a new record with
 * the same identity. The partial filter matches only documents whose
 * `archived` is false, so the start-up migration
 * (helpers/migratePatientArchive.ts) gives older patients the flag first,
 * then creates this index and drops the older unique index on the same key
 * without a filter (build step 2b, which itself replaced
 * PATIENT_IDENTITY_INDEX_BEFORE_PRACTICES).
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

export const PATIENT_IDENTITY_INDEX_OPTIONS = {
  name: "patient_identity_active_unique",
  unique: true,
  partialFilterExpression: { archived: false },
};

patientsSchema.index(PATIENT_IDENTITY_INDEX, PATIENT_IDENTITY_INDEX_OPTIONS);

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
