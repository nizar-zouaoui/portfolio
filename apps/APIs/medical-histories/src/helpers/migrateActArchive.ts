/**
 * Start-up migration of build step 6b for acts (archive instead of delete),
 * run after the practice migration (which may still create the older index
 * on a database from before step 2b):
 *
 * 1. every act without `archived` gets `archived: false`;
 * 2. the unique partial index `act_name_active_unique` on
 *    `{ practiceId, name }` with `{ archived: false }` is created;
 * 3. the older unique index on `{ practiceId, name }` without a filter is
 *    dropped (after step 2).
 *
 * Nothing is deleted; a second run changes nothing (helpers/archiveIndex.ts).
 */
import Acts, { ACT_NAME_INDEX, ACT_NAME_INDEX_OPTIONS } from "models/acts";

import { ArchiveIndexResult, migrateArchiveIndex } from "helpers/archiveIndex";
import logger from "helpers/logger";

export const migrateActArchive = async (): Promise<ArchiveIndexResult> => {
  const result = await migrateArchiveIndex(
    Acts.collection,
    ACT_NAME_INDEX,
    ACT_NAME_INDEX_OPTIONS.name
  );
  logger.info(
    `Act archive migration: ${result.flagged} acts given archived: false; ` +
      `unique index on practiceId, name for active acts ${result.created ? "created" : "already present"}, ` +
      `${result.dropped} older act name index dropped`
  );
  return result;
};
