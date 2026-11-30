import {
  PaginatedResult,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";

import { DOCTOR_APPLICATION_STATUS } from "../enums";
import {
  DoctorApplicationCreateBody,
  DoctorApplicationRejectBody,
  LeanDoctorApplicationDocument,
} from "../models/doctorApplications";

export type DoctorApplicationRouteTypes = {
  /**
   * POST: the caller applies (any signed-in account; the applicant and its
   * email come from the token). GET: every application, administrators only.
   */
  "/applications/": {
    POST: {
      body: DoctorApplicationCreateBody;
      response: LeanDoctorApplicationDocument;
    };
    GET: {
      query: {
        page?: number;
        limit?: number;
        ["sort-direction"]?: SortDirection;
        ["sort-field"]?: string;
        keyword?: string;
        status?: DOCTOR_APPLICATION_STATUS;
      };
      response: PaginatedResult<LeanDoctorApplicationDocument>;
    };
  };
  /** The caller's own applications, newest first. */
  "/applications/mine": {
    GET: {
      response: LeanDoctorApplicationDocument[];
    };
  };
  "/applications/:id": {
    GET: {
      response: LeanDoctorApplicationDocument;
      params: {
        id: string;
      };
    };
  };
  /**
   * Creates the practice (once), sets APPROVED and asks the auth API to make
   * the applicant a DOCTOR of it. Repeatable; 502 when the role could not be
   * granted (the application stays APPROVED with roleGranted false).
   */
  "/applications/:id/approve": {
    POST: {
      response: LeanDoctorApplicationDocument;
      params: {
        id: string;
      };
    };
  };
  /** Only from PENDING. */
  "/applications/:id/reject": {
    POST: {
      body: DoctorApplicationRejectBody;
      response: LeanDoctorApplicationDocument;
      params: {
        id: string;
      };
    };
  };
};
