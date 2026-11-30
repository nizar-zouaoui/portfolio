import {
  PaginatedResult,
  SortDirection,
} from "@nizar-repo/shared-types/PaginationTypes";

import { LeanActDocument } from "../models/acts";
import { LeanAppointmentDocument } from "../models/appointments";
import {
  IMedicalHistory,
  MedicalHistoryLinkState,
} from "../models/medical-histories";

export type MedicalHistoryRouteTypes = {
  "/medical-histories/": {
    POST: {
      body: IMedicalHistory;
      response: string;
    };
  };
  /** The practice removes the history's account link (idempotent). */
  "/medical-histories/:id/link": {
    DELETE: {
      response: { linked: boolean };
      params: { id: string };
    };
  };
  "/medical-histories/:id": {
    DELETE: {
      response: string;
      params: {
        id: string;
      };
    };
    GET: {
      /**
       * One page of the history's appointments, and `link`: whether the
       * history is linked to an online account (and since when), else null.
       */
      response: PaginatedResult<
        Omit<LeanAppointmentDocument, "acts"> & {
          acts: (LeanActDocument & {
            teeth: string;
          })[];
        }
      > & { link: MedicalHistoryLinkState | null };
      params: {
        id: string;
      };
      query: {
        page?: number;
        limit?: number;
        ["sort-direction"]?: SortDirection;
        ["sort-field"]?: string;
        keyword?: string;
      };
    };
  };
};
