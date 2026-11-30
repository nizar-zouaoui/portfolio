import {
  PaginatedResult,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";

import {
  LeanPracticeDocument,
  PracticeMineUpdateBody,
  PracticeStatusBody,
} from "../models/practices";

export type PracticeRouteTypes = {
  /** The caller's own practice: the id comes from the token only. */
  "/practices/mine": {
    GET: {
      response: LeanPracticeDocument;
    };
    PATCH: {
      body: PracticeMineUpdateBody;
      response: string;
    };
  };
  "/practices/": {
    GET: {
      query: {
        page?: number;
        limit?: number;
        ["sort-direction"]?: SortDirection;
        ["sort-field"]?: string;
        keyword?: string;
      };
      response: PaginatedResult<LeanPracticeDocument>;
    };
  };
  "/practices/:id": {
    GET: {
      response: LeanPracticeDocument;
      params: {
        id: string;
      };
    };
  };
  "/practices/:id/status": {
    PATCH: {
      body: PracticeStatusBody;
      response: string;
      params: {
        id: string;
      };
    };
  };
};
