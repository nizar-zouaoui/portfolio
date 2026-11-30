/**
 * Start-up migration to practice-owned patients (build step 2b):
 *
 * 1. every patient without `practiceId` is placed in the first practice
 *    (FIRST_PRACTICE_ID), where today's data and accounts went in step 2a;
 * 2. the unique index on `{ fullName, birthDate, phoneNumber }` is replaced
 *    by the unique index on `{ practiceId, fullName, birthDate, phoneNumber }`
 *    (the same patient may exist in two practices).
 *
 * Nothing is deleted. A patient that already has a practice is not touched,
 * so a second run changes nothing.
 */
import { FIRST_PRACTICE_ID } from "@nizar-repo/shared-types/practices";
import Patients, {
  PATIENT_IDENTITY_INDEX,
  PATIENT_IDENTITY_INDEX_BEFORE_PRACTICES,
} from "models/patients";

import logger from "helpers/logger";
import { IndexReplacement, replaceIndex } from "helpers/replaceIndex";

export interface PatientPracticeMigrationResult {
  /** Patients that got `practiceId = FIRST_PRACTICE_ID`. */
  patientsPlaced: number;
  identityIndex: IndexReplacement;
}

export const migratePatientsToPractices =
  async (): Promise<PatientPracticeMigrationResult> => {
    const { modifiedCount } = await Patients.collection.updateMany(
      { practiceId: null },
      { $set: { practiceId: FIRST_PRACTICE_ID } }
    );
    const identityIndex = await replaceIndex(
      Patients.collection,
      PATIENT_IDENTITY_INDEX_BEFORE_PRACTICES,
      PATIENT_IDENTITY_INDEX,
      { unique: true }
    );

    logger.info(
      `Practice migration: ${modifiedCount} patients placed in ${FIRST_PRACTICE_ID}; ` +
        `unique index on practiceId, fullName, birthDate, phoneNumber ${identityIndex.created ? "created" : "already present"}; ` +
        `${identityIndex.dropped} old unique index on fullName, birthDate, phoneNumber dropped`
    );
    return { patientsPlaced: modifiedCount, identityIndex };
  };
