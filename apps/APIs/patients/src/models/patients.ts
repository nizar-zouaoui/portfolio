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
  },
  { timestamps: true }
);

patientsSchema.index(
  { fullName: 1, birthDate: 1, phoneNumber: 1 },
  { unique: true }
);

const findPaginatedPatients: PatientsTypeStaticMethods["findPaginated"] =
  async function (this: PatientModel, query) {
    const validQuery: ValidPaginationQuery = {
      ...query,
      page: query.page ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_PAGE,
      limit: query.limit ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_LIMIT,
    };

    const [paginatedResult] = await this.aggregate<
      PaginatedResult<LeanPatientDocument>
    >(getPaginationPipeline(validQuery));

    return paginatedResult ?? emptyPage(validQuery.page);
  };
patientsSchema.static("findPaginated", findPaginatedPatients);

const Patients = model<LeanPatientDocument, PatientModel>(
  "Patients",
  patientsSchema
);

export default Patients;
