import {
  DOCTOR_APPLICATION_STATUS,
  DoctorApplicationModel,
  DoctorApplicationsTypeStaticMethods,
  LeanDoctorApplicationDocument,
} from "@nizar-repo/practices-types";
import { emptyPage } from "@nizar-repo/shared-types/pagination";
import { PaginatedResult } from "@nizar-repo/shared-types/PaginationTypes";
import {
  DEFAULT_PAGINATION_LIMITS,
  ValidPaginationQuery,
} from "@nizar-repo/shared-types/validation";
import { model, PipelineStage, Schema } from "mongoose";

import getApplicationsPipeline from "helpers/findPaginatedApplications";

const addressSchema = new Schema(
  {
    street: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    city: { type: String, trim: true, required: true },
    country: { type: String, trim: true },
  },
  { _id: false }
);

const doctorApplicationsSchema = new Schema<
  LeanDoctorApplicationDocument,
  DoctorApplicationModel
>(
  {
    userId: { type: String, required: true },
    applicantEmail: { type: String, required: true, trim: true, lowercase: true },
    status: {
      type: String,
      enum: Object.values(DOCTOR_APPLICATION_STATUS),
      default: DOCTOR_APPLICATION_STATUS.PENDING,
      required: true,
    },
    practiceName: { type: String, required: true, trim: true },
    address: { type: addressSchema, required: true },
    phoneNumber: { type: String, required: true, trim: true },
    licenceNumber: { type: String, required: true, trim: true },
    rejectionReason: { type: String, trim: true },
    decidedBy: { type: String },
    decidedAt: { type: Date },
    practiceId: { type: String },
    roleGranted: { type: Boolean, required: true, default: false },
  },
  { timestamps: true }
);

/**
 * At most one PENDING application per account: a unique index on userId
 * that only covers pending applications, so decided ones (any number) do
 * not count. A second pending insert fails with a duplicate key error, even
 * when two arrive at the same time.
 */
export const ONE_PENDING_PER_ACCOUNT_INDEX = {
  key: { userId: 1 },
  options: {
    unique: true,
    partialFilterExpression: { status: DOCTOR_APPLICATION_STATUS.PENDING },
    name: "one_pending_application_per_account",
  },
} as const;

doctorApplicationsSchema.index(
  ONE_PENDING_PER_ACCOUNT_INDEX.key,
  ONE_PENDING_PER_ACCOUNT_INDEX.options
);
// The applicant's own list, newest first.
doctorApplicationsSchema.index({ userId: 1, createdAt: -1 });
// The administrators' list, filtered by status.
doctorApplicationsSchema.index({ status: 1, createdAt: -1 });

const findPaginatedApplications: DoctorApplicationsTypeStaticMethods["findPaginated"] =
  async function (this: DoctorApplicationModel, query) {
    const validQuery: ValidPaginationQuery & { status?: DOCTOR_APPLICATION_STATUS } = {
      ...query,
      page: query.page ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_PAGE,
      limit: query.limit ?? DEFAULT_PAGINATION_LIMITS.DEFAULT_LIMIT,
    };

    const [paginatedResult] = await this.aggregate<
      PaginatedResult<LeanDoctorApplicationDocument>
    >(getApplicationsPipeline(validQuery) as PipelineStage[]);

    return paginatedResult ?? emptyPage(validQuery.page);
  };
doctorApplicationsSchema.static("findPaginated", findPaginatedApplications);

const DoctorApplications = model<
  LeanDoctorApplicationDocument,
  DoctorApplicationModel
>("DoctorApplications", doctorApplicationsSchema, "doctorapplications");

export default DoctorApplications;
