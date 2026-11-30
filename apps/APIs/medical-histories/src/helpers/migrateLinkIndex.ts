/**
 * Start-up migration of build step 6a: makes sure the unique partial index
 * "one linked medical history per account in a practice" exists on
 * `medicalhistories`, exactly as models/medical-histories.ts declares it
 * (MEDICAL_HISTORY_LINK_INDEX and its options), whatever Mongoose's
 * autoIndex did or did not do.
 *
 * Safe to repeat:
 * - the index already there with the same key, uniqueness and partial filter:
 *   nothing happens;
 * - an index with that name or key but other options (an older or hand-made
 *   one): it is dropped and the right one is created;
 * - no index (or no collection yet): it is created.
 *
 * No history carried `linkedUserId` before this step, so creating the unique
 * index cannot fail on existing data. No document is changed.
 */
import MedicalHistories, {
  MEDICAL_HISTORY_LINK_INDEX,
  MEDICAL_HISTORY_LINK_INDEX_OPTIONS,
} from "models/medical-histories";
import { isDeepStrictEqual } from "node:util";

import logger from "helpers/logger";

export interface LinkIndexMigrationResult {
  /** The index was missing (or wrong) and was created. */
  created: boolean;
  /** Wrong indexes dropped first (same name or key, other options). */
  dropped: number;
}

const NAMESPACE_NOT_FOUND = 26;

type IndexInfo = {
  name?: string;
  key: Record<string, unknown>;
  unique?: boolean;
  partialFilterExpression?: unknown;
};

const sameKey = (key: Record<string, unknown>) =>
  isDeepStrictEqual(Object.entries(key), Object.entries(MEDICAL_HISTORY_LINK_INDEX));

const isExpected = (index: IndexInfo) =>
  index.name === MEDICAL_HISTORY_LINK_INDEX_OPTIONS.name &&
  sameKey(index.key) &&
  index.unique === true &&
  isDeepStrictEqual(
    index.partialFilterExpression,
    MEDICAL_HISTORY_LINK_INDEX_OPTIONS.partialFilterExpression
  );

const listIndexes = async (): Promise<IndexInfo[]> => {
  try {
    return (await MedicalHistories.collection.indexes()) as IndexInfo[];
  } catch (error) {
    if ((error as { code?: unknown })?.code === NAMESPACE_NOT_FOUND) return [];
    throw error;
  }
};

export const migrateLinkIndex = async (): Promise<LinkIndexMigrationResult> => {
  const indexes = await listIndexes();
  if (indexes.some(isExpected)) {
    logger.info("Link index migration: the account link index is in place");
    return { created: false, dropped: 0 };
  }

  let dropped = 0;
  for (const index of indexes) {
    if (!index.name || index.name === "_id_") continue;
    if (index.name !== MEDICAL_HISTORY_LINK_INDEX_OPTIONS.name && !sameKey(index.key)) continue;
    await MedicalHistories.collection.dropIndex(index.name);
    dropped++;
  }
  await MedicalHistories.collection.createIndex(
    { ...MEDICAL_HISTORY_LINK_INDEX },
    {
      ...MEDICAL_HISTORY_LINK_INDEX_OPTIONS,
      partialFilterExpression: { ...MEDICAL_HISTORY_LINK_INDEX_OPTIONS.partialFilterExpression },
    }
  );
  logger.info(
    `Link index migration: account link index created (${dropped} differing index dropped)`
  );
  return { created: true, dropped };
};
