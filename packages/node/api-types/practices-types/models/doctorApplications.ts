import { Jsonified } from "@nizar-repo/shared-types/json";
import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";
import { FlattenMaps, HydratedDocument, Model, Types } from "mongoose";

import { DOCTOR_APPLICATION_STATUS } from "../enums";

/** The practice's address on an application: the city is required. */
export interface IDoctorApplicationAddress {
  street?: string;
  postalCode?: string;
  city: string;
  country?: string;
}

/** What the applicant writes (POST /applications). */
export interface DoctorApplicationCreateBody {
  practiceName: string;
  address: IDoctorApplicationAddress;
  phoneNumber: string;
  licenceNumber: string;
}

export interface IDoctorApplication extends DoctorApplicationCreateBody {
  /** The applicant's account (from its token, never from the body). */
  userId: string;
  /** The applicant's email at the time of the application (from its token). */
  applicantEmail: string;
  status: DOCTOR_APPLICATION_STATUS;
  /** Set when an administrator rejects the application. */
  rejectionReason?: string;
  /** The administrator who approved or rejected it. */
  decidedBy?: string;
  decidedAt?: Date;
  /** The practice approval created (set when the application is approved). */
  practiceId?: string;
  /**
   * True once the auth API confirmed that the applicant is a DOCTOR of
   * `practiceId`. An APPROVED application with `roleGranted: false` is
   * "approved, role not granted yet": approving it again retries the grant.
   */
  roleGranted: boolean;
}

export interface IDoctorApplicationDocument extends IDoctorApplication {
  createdAt?: Date;
  updatedAt?: Date;
}
export type HydratedDoctorApplicationDocument =
  HydratedDocument<IDoctorApplicationDocument>;
export type LeanDoctorApplicationDocument =
  FlattenMaps<IDoctorApplicationDocument> & {
    _id: Types.ObjectId;
  };

/** A doctor application as the API's callers read it (JSON): the id and the dates are strings. */
export type DoctorApplicationJson = Jsonified<LeanDoctorApplicationDocument>;

/** GET /applications: the pagination query plus an optional status filter. */
export type DoctorApplicationsQuery = PaginationQuery & {
  status?: DOCTOR_APPLICATION_STATUS;
};

export type DoctorApplicationModel = Model<LeanDoctorApplicationDocument> &
  DoctorApplicationsTypeStaticMethods;

export type DoctorApplicationsTypeStaticMethods = {
  findPaginated: (
    this: DoctorApplicationModel,
    args: DoctorApplicationsQuery
  ) => Promise<PaginatedResult<LeanDoctorApplicationDocument>>;
};

/** POST /applications/:id/reject (administrators). */
export type DoctorApplicationRejectBody = {
  reason: string;
};
