import {
  LeanMedicalHistoryDocument,
  MedicalHistoryModel,
} from "@nizar-repo/medical-histories-types";
import { model, Schema } from "mongoose";

/**
 * The patient file. Its appointments point to it (`appointments.medicalHistoryId`);
 * it keeps no list of them. It belongs to one practice (`practiceId`, from the
 * caller's token: the patients API's service token carries the practice of the
 * user who created the patient). Always read by `_id` and `practiceId`, so the
 * `_id` index serves it.
 *
 * The account link (build step 6a): `linkedUserId`, `linkedAt`, `linkedBy`
 * are written only by services/links (a member of the practice links, the
 * practice or the account unlinks); never from a request body.
 */
const medicalHistoriesSchema = new Schema<
  LeanMedicalHistoryDocument,
  MedicalHistoryModel
>(
  {
    practiceId: { type: String, required: true },
    linkedUserId: { type: String, required: false },
    linkedAt: { type: Date, required: false },
    linkedBy: { type: String, required: false },
    linkedAccountEmail: { type: String, required: false },
    linkedByEmail: { type: String, required: false },
    unlinkedUserId: { type: String, required: false },
  },
  { timestamps: true }
);

/**
 * One linked medical history per account in a practice, enforced by the
 * database (no transactions on a standalone MongoDB): of two links of one
 * account to two histories of a practice, only one can be stored; the other
 * fails with a duplicate key. Histories without a link are not in the index.
 * It also serves GET /bookings/mine (the histories linked to an account).
 *
 * Created by the start-up migration (helpers/migrateLinkIndex.ts) and
 * declared here with the same name and options for autoIndex.
 */
export const MEDICAL_HISTORY_LINK_INDEX = { practiceId: 1, linkedUserId: 1 } as const;
export const MEDICAL_HISTORY_LINK_INDEX_OPTIONS = {
  name: "medical_history_account_link_unique",
  unique: true,
  partialFilterExpression: { linkedUserId: { $exists: true } },
};

medicalHistoriesSchema.index(
  MEDICAL_HISTORY_LINK_INDEX,
  MEDICAL_HISTORY_LINK_INDEX_OPTIONS
);

/** GET /bookings/mine: the histories linked to the caller, in any practice. */
export const LINKED_ACCOUNT_INDEX = { linkedUserId: 1 } as const;
medicalHistoriesSchema.index(LINKED_ACCOUNT_INDEX, {
  partialFilterExpression: { linkedUserId: { $exists: true } },
});

const MedicalHistories = model<LeanMedicalHistoryDocument, MedicalHistoryModel>(
  "MedicalHistories",
  medicalHistoriesSchema
);

export default MedicalHistories;
