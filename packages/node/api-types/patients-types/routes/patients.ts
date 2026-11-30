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
    DELETE: {
      response: string;
      params: {
        id: string;
      };
    };
    GET: {
      response: LeanPatientDocument;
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
