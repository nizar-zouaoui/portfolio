/**
 * The act values an appointment shows (build step 6b).
 *
 * Every appointment stores, for each of its acts, the act's `name` and
 * `price` as they were when the act was put on it. Reads show those stored
 * values; only a legacy entry without them (an act that no longer existed
 * when the start-up backfill ran, helpers/migrateActSnapshots.ts) falls back
 * to the act's current values, and only from an act of the appointment's
 * own practice.
 */
import Acts from "models/acts";
import { isValidObjectId } from "mongoose";

/** One act entry as an appointment stores it. */
export type StoredActEntry = {
  id: string;
  teeth?: string;
  name?: string;
  price?: number;
};

/** True when the entry carries both stored values. */
export const hasSnapshot = (entry: { name?: unknown; price?: unknown }) =>
  typeof entry.name === "string" && typeof entry.price === "number";

/**
 * Fills, on each item, the act entries that lack a stored name or price
 * with the current values of the act of the item's own practice (the
 * legacy fallback). Entries with stored values are returned as they are;
 * an entry whose act is gone, or belongs to another practice, is left as it
 * is. One query for all items.
 */
export const withLegacyActValues = async <
  T extends { practiceId: string; acts?: StoredActEntry[] },
>(
  items: T[]
): Promise<T[]> => {
  const ids = [
    ...new Set(
      items.flatMap((item) =>
        (item.acts ?? [])
          .filter((entry) => !hasSnapshot(entry) && isValidObjectId(entry.id))
          .map((entry) => entry.id)
      )
    ),
  ];
  if (ids.length === 0) return items;
  const acts = new Map(
    (
      await Acts.find(
        { _id: { $in: ids } },
        { name: 1, price: 1, practiceId: 1 }
      ).lean()
    ).map((act) => [act._id.toString(), act])
  );
  return items.map((item) => ({
    ...item,
    acts: (item.acts ?? []).map((entry) => {
      if (hasSnapshot(entry)) return entry;
      const act = acts.get(entry.id);
      // Only an act of the appointment's own practice is ever read.
      if (!act || act.practiceId !== item.practiceId) return entry;
      return {
        ...entry,
        name: typeof entry.name === "string" ? entry.name : act.name,
        price: typeof entry.price === "number" ? entry.price : act.price,
      };
    }),
  }));
};
