/**
 * Start-up migration of build step 6b for patients (archive instead of
 * delete), run after the practice migration (which may still create the
 * older index on a database from before step 2b):
 *
 * 1. every patient without `archived` gets `archived: false`;
 * 2. the unique partial index `patient_identity_active_unique` on
 *    `{ practiceId, fullName, birthDate, phoneNumber }` with
 *    `{ archived: false }` is created;
 * 3. the older unique index on the same key without a filter is dropped
 *    (after step 2).
 *
 * Nothing is deleted; a second run changes nothing (helpers/archiveIndex.ts).
 */
import Patients, {
  PATIENT_IDENTITY_INDEX,
  PATIENT_IDENTITY_INDEX_OPTIONS,
} from "models/patients";

import { ArchiveIndexResult, migrateArchiveIndex } from "helpers/archiveIndex";
import logger from "helpers/logger";

export const migratePatientArchive = async (): Promise<ArchiveIndexResult> => {
  const result = await migrateArchiveIndex(
    Patients.collection,
    PATIENT_IDENTITY_INDEX,
    PATIENT_IDENTITY_INDEX_OPTIONS.name
  );
  logger.info(
    `Patient archive migration: ${result.flagged} patients given archived: false; ` +
      `unique index on practiceId, fullName, birthDate, phoneNumber for active patients ${result.created ? "created" : "already present"}, ` +
      `${result.dropped} older patient identity index dropped`
  );
  return result;
};
