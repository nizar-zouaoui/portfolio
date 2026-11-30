/**
 * Replaces one index by another on a raw collection, safely and repeatably:
 *
 * 1. the new index is created unless an index with exactly its key already
 *    exists (so the uniqueness is never unprotected in between);
 * 2. every index whose key is exactly the old key is dropped. An old index
 *    that is already gone (or a collection that does not exist yet) is not
 *    an error.
 *
 * Mongoose's autoIndex only ever creates indexes; dropping the old one is
 * done here, explicitly. Nothing else is touched and no document is changed.
 */
import { mongo } from "mongoose";

export type IndexKey = Record<string, 1 | -1>;

export interface IndexReplacement {
  /** The new index did not exist and was created. */
  created: boolean;
  /** Number of old indexes dropped (0 when already gone). */
  dropped: number;
}

/** MongoDB error codes: the collection or the index does not exist. */
const NAMESPACE_NOT_FOUND = 26;
const INDEX_NOT_FOUND = 27;

const codeOf = (error: unknown) =>
  typeof error === "object" && error !== null
    ? (error as { code?: unknown }).code
    : undefined;

/** Same fields, same order, same directions. */
const sameKey = (key: Record<string, unknown>, expected: IndexKey) => {
  const a = Object.entries(key);
  const b = Object.entries(expected);
  return (
    a.length === b.length &&
    a.every(([field, direction], i) => field === b[i][0] && direction === b[i][1])
  );
};

const listIndexes = async (collection: mongo.Collection) => {
  try {
    return await collection.indexes();
  } catch (error) {
    if (codeOf(error) === NAMESPACE_NOT_FOUND) return [];
    throw error;
  }
};

export const replaceIndex = async (
  collection: mongo.Collection,
  oldKey: IndexKey,
  newKey: IndexKey,
  options: mongo.CreateIndexesOptions = {}
): Promise<IndexReplacement> => {
  const before = await listIndexes(collection);
  const created = !before.some((index) => sameKey(index.key, newKey));
  if (created) await collection.createIndex(newKey, options);

  let dropped = 0;
  for (const index of await listIndexes(collection)) {
    if (!index.name || !sameKey(index.key, oldKey)) continue;
    try {
      await collection.dropIndex(index.name);
      dropped++;
    } catch (error) {
      if (codeOf(error) !== INDEX_NOT_FOUND) throw error;
    }
  }
  return { created, dropped };
};
