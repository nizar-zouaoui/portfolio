/**
 * Start-up migration to practice-owned clinical data (build step 2b), run
 * after the appointment migration:
 *
 * 1. every act, appointment (including one without `medicalHistoryId`) and
 *    medical history without `practiceId` is placed in the first practice
 *    (FIRST_PRACTICE_ID), where today's data and accounts went in step 2a;
 * 2. the unique index on act `name` is replaced by the unique index on
 *    `{ practiceId, name }` (two practices may name an act alike);
 * 3. the appointment index `{ medicalHistoryId, startsAt }` is replaced by
 *    `{ practiceId, medicalHistoryId, startsAt }`, which the scoped queries use.
 *
 * Nothing is deleted. A document that already has a practice is not
 * touched, so a second run changes nothing.
 */
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import Acts, { ACT_NAME_INDEX, ACT_NAME_INDEX_BEFORE_PRACTICES } from "models/acts";
import Appointments, {
  APPOINTMENT_HISTORY_INDEX,
  APPOINTMENT_HISTORY_INDEX_BEFORE_PRACTICES,
} from "models/appointments";
import MedicalHistories from "models/medical-histories";

import logger from "helpers/logger";
import { IndexReplacement, replaceIndex } from "helpers/replaceIndex";

export interface ClinicalPracticeMigrationResult {
  actsPlaced: number;
  appointmentsPlaced: number;
  medicalHistoriesPlaced: number;
  actNameIndex: IndexReplacement;
  appointmentHistoryIndex: IndexReplacement;
}

const placeInFirstPractice = async (collection: typeof Acts.collection) =>
  (
    await collection.updateMany(
      { practiceId: null },
      { $set: { practiceId: FIRST_PRACTICE_ID } }
    )
  ).modifiedCount;

export const migrateClinicalDataToPractices =
  async (): Promise<ClinicalPracticeMigrationResult> => {
    const actsPlaced = await placeInFirstPractice(Acts.collection);
    const appointmentsPlaced = await placeInFirstPractice(Appointments.collection);
    const medicalHistoriesPlaced = await placeInFirstPractice(
      MedicalHistories.collection
    );
    const actNameIndex = await replaceIndex(
      Acts.collection,
      ACT_NAME_INDEX_BEFORE_PRACTICES,
      ACT_NAME_INDEX,
      { unique: true }
    );
    const appointmentHistoryIndex = await replaceIndex(
      Appointments.collection,
      APPOINTMENT_HISTORY_INDEX_BEFORE_PRACTICES,
      APPOINTMENT_HISTORY_INDEX
    );

    logger.info(
      `Practice migration: ${actsPlaced} acts, ${appointmentsPlaced} appointments and ${medicalHistoriesPlaced} medical histories placed in ${FIRST_PRACTICE_ID}; ` +
        `unique index on practiceId, name ${actNameIndex.created ? "created" : "already present"}, ${actNameIndex.dropped} old unique index on name dropped; ` +
        `appointment index on practiceId, medicalHistoryId, startsAt ${appointmentHistoryIndex.created ? "created" : "already present"}, ${appointmentHistoryIndex.dropped} old index on medicalHistoryId, startsAt dropped`
    );
    return {
      actsPlaced,
      appointmentsPlaced,
      medicalHistoriesPlaced,
      actNameIndex,
      appointmentHistoryIndex,
    };
  };
