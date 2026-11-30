/**
 * Archive instead of delete (build step 6b), the database side, on a raw
 * collection, safely and repeatably:
 *
 * 1. every document without `archived` gets `archived: false` (a partial
 *    filter `{ archived: false }` cannot match a missing field, so this comes
 *    first); no other field and no other document is touched;
 * 2. the unique PARTIAL index (`name`, `key`, `partialFilterExpression`
 *    `{ archived: false }`) is created unless an index with exactly that
 *    name, key, uniqueness and filter exists; an index with that NAME but
 *    other options is dropped first (it is not the one this step relies on);
 * 3. only then every other index whose key is exactly `key` (the older
 *    unique index without a filter) is dropped: the new index exists before
 *    the old one goes, so uniqueness among active documents is never
 *    unprotected.
 *
 * Creating the partial index cannot fail on existing data: the older unique
 * index on the same key already made every document unique on it.
 * No document is deleted. A second run changes nothing.
 *
 * One copy in each API that archives (medical-histories: acts; patients:
 * patients), like replaceIndex.ts: no shared runtime package with mongoose.
 */
import { mongo } from "mongoose";
import { isDeepStrictEqual } from "node:util";

export type IndexKey = Record<string, 1 | -1>;

export interface ArchiveIndexResult {
  /** Documents that had no `archived` flag and were given `archived: false`. */
  flagged: number;
  /** The partial index was missing (or different) and was created. */
  created: boolean;
  /** Older indexes on the same key (or the same name, other options) dropped. */
  dropped: number;
}

/** The filter of the partial unique index: only active documents. */
export const ACTIVE_ONLY_FILTER = { archived: false } as const;

const NAMESPACE_NOT_FOUND = 26;
const INDEX_NOT_FOUND = 27;

const codeOf = (error: unknown) =>
  typeof error === "object" && error !== null
    ? (error as { code?: unknown }).code
    : undefined;

type IndexInfo = {
  name?: string;
  key: Record<string, unknown>;
  unique?: boolean;
  partialFilterExpression?: unknown;
};

const sameKey = (key: Record<string, unknown>, expected: IndexKey) =>
  isDeepStrictEqual(Object.entries(key), Object.entries(expected));

const listIndexes = async (collection: mongo.Collection): Promise<IndexInfo[]> => {
  try {
    return (await collection.indexes()) as IndexInfo[];
  } catch (error) {
    if (codeOf(error) === NAMESPACE_NOT_FOUND) return [];
    throw error;
  }
};

const dropIndex = async (collection: mongo.Collection, name: string) => {
  try {
    await collection.dropIndex(name);
    return 1;
  } catch (error) {
    if (codeOf(error) === INDEX_NOT_FOUND) return 0;
    throw error;
  }
};

export const migrateArchiveIndex = async (
  collection: mongo.Collection,
  key: IndexKey,
  name: string
): Promise<ArchiveIndexResult> => {
  const flagged = (
    await collection.updateMany(
      { archived: { $exists: false } },
      { $set: { archived: false } }
    )
  ).modifiedCount;

  const isExpected = (index: IndexInfo) =>
    index.name === name &&
    sameKey(index.key, key) &&
    index.unique === true &&
    isDeepStrictEqual(index.partialFilterExpression, ACTIVE_ONLY_FILTER);

  let dropped = 0;
  let created = false;
  const before = await listIndexes(collection);
  if (!before.some(isExpected)) {
    if (before.some((index) => index.name === name))
      dropped += await dropIndex(collection, name);
    await collection.createIndex(
      { ...key },
      { name, unique: true, partialFilterExpression: { ...ACTIVE_ONLY_FILTER } }
    );
    created = true;
  }

  for (const index of await listIndexes(collection)) {
    if (!index.name || index.name === name || !sameKey(index.key, key)) continue;
    dropped += await dropIndex(collection, index.name);
  }
  return { flagged, created, dropped };
};
