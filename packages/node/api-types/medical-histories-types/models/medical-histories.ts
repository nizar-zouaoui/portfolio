import {
  PaginatedResult,
  PaginationQuery,
} from "@nizar-repo/shared-types/PaginationTypes";
import { FlattenMaps, HydratedDocument, Model, Types } from "mongoose";

/**
 * A medical history is the patient file its appointments point to (each
 * appointment stores `medicalHistoryId`). It holds no field of its own yet.
 */
export type IMedicalHistory = Record<never, never>;
export interface IMedicalHistoryDocument extends IMedicalHistory {
  /**
   * The practice that owns the medical history (a 24-hex id). Set by the API from the
   * caller's token on create; never read from a request and never changed.
   */
  practiceId: string;
  /*
   * The account link (build step 6a): set only by a member of the practice
   * (POST /appointments/:id/link), removed by the practice (DELETE
   * /medical-histories/:id/link) or by the account (POST
   * /bookings/:id/unlink). Never read from a request body. One linked
   * account per history, and one linked history per account in a practice
   * (unique partial index MEDICAL_HISTORY_LINK_INDEX).
   */
  /** The linked account (its user id). */
  linkedUserId?: string;
  /** When the link was made. */
  linkedAt?: Date;
  /** The member of the practice (user id) who made the link. */
  linkedBy?: string;
  /** The linked account's email, from the booking it was linked through. */
  linkedAccountEmail?: string;
  /** The email of the member who made the link (from its token). */
  linkedByEmail?: string;
  /**
   * The account whose link was removed last; only lets that account repeat
   * its own unlink (idempotent) and never grants any access.
   */
  unlinkedUserId?: string;
}

/**
 * What a practice sees of a history's link (GET /medical-histories/:id, a
 * practice-scoped route only): since when, the linked account's email as
 * the booking gave it, and the email of the member who linked it. Never the
 * account's id; never in a patient-facing answer.
 */
export interface MedicalHistoryLinkState {
  linkedAt: string;
  accountEmail: string | null;
  linkedByEmail: string | null;
}
export type HydratedMedicalHistoryDocument =
  HydratedDocument<IMedicalHistoryDocument>;
export type LeanMedicalHistoryDocument =
  FlattenMaps<IMedicalHistoryDocument> & {
    _id: Types.ObjectId;
  };

export type MedicalHistoryModel = Model<LeanMedicalHistoryDocument> &
  MedicalHistoriesTypeStaticMethods;

export type MedicalHistoriesTypeStaticMethods = {
  findPaginated: (
    this: MedicalHistoryModel,
    args: PaginationQuery
  ) => Promise<PaginatedResult<LeanMedicalHistoryDocument>>;
};
