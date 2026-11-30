/**
 * Start-up migration of build step 5b: makes sure the unique partial index
 * that prevents double online bookings exists on `appointments`, exactly as
 * models/appointments.ts declares it (ONLINE_BOOKING_SLOTS_INDEX and its
 * options), whatever Mongoose's autoIndex did or did not do.
 *
 * Safe to repeat:
 * - the index already there with the same key, uniqueness and partial filter:
 *   nothing happens;
 * - an index with that name or key but other options (an older or hand-made
 *   one): it is dropped and the right one is created;
 * - no index (or no collection yet): it is created.
 *
 * Only online bookings carry `slots`, and none existed before this step, so
 * creating the unique index cannot fail on existing data. No document is
 * changed.
 */
import Appointments, {
  ONLINE_BOOKING_SLOTS_INDEX,
  ONLINE_BOOKING_SLOTS_INDEX_OPTIONS,
} from "models/appointments";
import { isDeepStrictEqual } from "node:util";

import logger from "helpers/logger";

export interface BookingIndexMigrationResult {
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
  isDeepStrictEqual(Object.entries(key), Object.entries(ONLINE_BOOKING_SLOTS_INDEX));

const isExpected = (index: IndexInfo) =>
  index.name === ONLINE_BOOKING_SLOTS_INDEX_OPTIONS.name &&
  sameKey(index.key) &&
  index.unique === true &&
  isDeepStrictEqual(
    index.partialFilterExpression,
    ONLINE_BOOKING_SLOTS_INDEX_OPTIONS.partialFilterExpression
  );

const listIndexes = async (): Promise<IndexInfo[]> => {
  try {
    return (await Appointments.collection.indexes()) as IndexInfo[];
  } catch (error) {
    if ((error as { code?: unknown })?.code === NAMESPACE_NOT_FOUND) return [];
    throw error;
  }
};

export const migrateBookingIndex = async (): Promise<BookingIndexMigrationResult> => {
  const indexes = await listIndexes();
  if (indexes.some(isExpected)) {
    logger.info("Booking index migration: the online booking index is in place");
    return { created: false, dropped: 0 };
  }

  let dropped = 0;
  for (const index of indexes) {
    if (!index.name || index.name === "_id_") continue;
    if (index.name !== ONLINE_BOOKING_SLOTS_INDEX_OPTIONS.name && !sameKey(index.key)) continue;
    await Appointments.collection.dropIndex(index.name);
    dropped++;
  }
  await Appointments.collection.createIndex(
    { ...ONLINE_BOOKING_SLOTS_INDEX },
    { ...ONLINE_BOOKING_SLOTS_INDEX_OPTIONS }
  );
  logger.info(
    `Booking index migration: online booking index created (${dropped} differing index dropped)`
  );
  return { created: true, dropped };
};
