import {
  PaginatedResult,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";

import { IAct, LeanActDocument } from "../models/acts";
export type ActRouteTypes = {
  "/acts/": {
    POST: {
      body: IAct;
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
         * "true" lists the archived acts instead of the active ones (default
         * "false").
         */
        archived?: "true" | "false";
      };
      response: PaginatedResult<LeanActDocument>;
    };
  };
  "/acts/:id": {
    PATCH: {
      body: Partial<IAct>;
      response: string;
      params: {
        id: string;
      };
    };
    /** Archives the act (idempotent); nothing is deleted. */
    DELETE: {
      response: string;
      params: {
        id: string;
      };
    };
    /** Answers an archived act too, with its `archived` flag. */
    GET: {
      response: LeanActDocument;
      params: {
        id: string;
      };
    };
  };
  /**
   * Un-archives the act (idempotent); 409 when an active act of the practice
   * already has its name.
   */
  "/acts/:id/restore": {
    POST: {
      response: string;
      params: {
        id: string;
      };
    };
  };
};
