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

/**
 * One act of an appointment in a history's list: the stored entry (`id`,
 * `teeth`, and the `name` and `price` it was put on the appointment with),
 * joined with the act of the same practice when it still exists (its other
 * fields, `archived` among them). The stored name and price always win; the
 * act's current ones show only for a legacy entry without them.
 */
export type HistoryAppointmentAct = {
  id: string;
  teeth?: string;
  name?: string;
  price?: number;
} & Partial<Omit<LeanActDocument, "name" | "price">>;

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
    /**
     * Removes an empty, unlinked history only (clean-up); 409 when it has
     * appointments or an account link.
     */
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
          acts: HistoryAppointmentAct[];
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
