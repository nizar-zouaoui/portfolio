import {
  PaginatedResult,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";

import {
  IPatient,
  LeanPatientDocument,
  PatientMatch,
  PatientMatchQuery,
} from "../models/patients";
export type PatientRouteTypes = {
  "/patients/": {
    POST: {
      body: IPatient;
      response: string;
    };
    GET: {
      query: {
        page?: number;
        limit?: number;
        ["sort-direction"]?: SortDirection;
        ["sort-field"]?: string;
        keyword?: string;
        /**
         * Only the patients whose medical history is one of these ids
         * (comma-separated 24-hex ids, at most 100).
         */
        medicalHistoryIds?: string;
        /**
         * "true" lists the archived patients instead of the active ones
         * (default: active ones; a `medicalHistoryIds` lookup without it
         * finds both, each with its `archived` flag).
         */
        archived?: "true" | "false";
      };
      response: PaginatedResult<LeanPatientDocument>;
    };
  };
  /**
   * At most 5 of the practice's patients that plausibly are the person
   * described, best first (suggestions only; nothing is linked).
   */
  "/patients/matches": {
    GET: {
      query: PatientMatchQuery;
      response: PatientMatch[];
    };
  };
  "/patients/:id": {
    PATCH: {
      body: Partial<IPatient>;
      response: string;
      params: {
        id: string;
      };
    };
    /** Archives the patient (idempotent); nothing is deleted. */
    DELETE: {
      response: string;
      params: {
        id: string;
      };
    };
    /** Answers an archived patient too, with its `archived` flag. */
    GET: {
      response: LeanPatientDocument;
      params: {
        id: string;
      };
    };
  };
  /**
   * Un-archives the patient (idempotent); 409 when an active patient of the
   * practice already has the same name, birth date and phone number.
   */
  "/patients/:id/restore": {
    POST: {
      response: string;
      params: {
        id: string;
      };
    };
  };

  "/patients/bulk": {
    POST: {
      body: IPatient[];
      response: string;
    };
  };
};
