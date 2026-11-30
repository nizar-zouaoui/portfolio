/**
 * Start-up migration of build step 6b: every appointment keeps the name and
 * price of each of its acts. Online bookings already stored them (step 5b);
 * practice-entered appointments stored only the act id. This backfills them
 * from the act AS IT IS NOW:
 *
 * - only the act entries that lack a `name` or a `price` are looked at, and
 *   only the missing value is written (a stored one is never replaced);
 * - only an act of the appointment's OWN practice is read (an id that names
 *   another practice's act is treated as missing);
 * - an entry whose act no longer exists is left as it is (reads then show
 *   what they can; nothing is invented);
 * - each appointment is written with one conditional update that matches
 *   only while its `acts` are still exactly what was read, so a concurrent
 *   change is never overwritten (it is picked up by the next start).
 *
 * Nothing is deleted. A second run writes nothing: the entries still without
 * a name are exactly those whose act is gone, and they are only counted.
 */
import Acts from "models/acts";
import Appointments from "models/appointments";
import { isValidObjectId, Types } from "mongoose";

import { StoredActEntry } from "helpers/actSnapshots";
import logger from "helpers/logger";

export interface ActSnapshotMigrationResult {
  /** Appointments whose acts were completed. */
  appointmentsUpdated: number;
  /** Act entries that got a name and/or a price. */
  entriesFilled: number;
  /** Act entries left without values: their act no longer exists here. */
  entriesWithoutAct: number;
}

const lacksValues = (entry: StoredActEntry) =>
  typeof entry.name !== "string" || typeof entry.price !== "number";

type ActValues = { name: string; price: number };

export const migrateActSnapshots =
  async (): Promise<ActSnapshotMigrationResult> => {
    const result: ActSnapshotMigrationResult = {
      appointmentsUpdated: 0,
      entriesFilled: 0,
      entriesWithoutAct: 0,
    };
    // practiceId + act id -> its current values (null: not in that practice).
    const cache = new Map<string, ActValues | null>();
    const actOf = async (practiceId: string, id: string) => {
      const cacheKey = `${practiceId}:${id}`;
      if (!cache.has(cacheKey)) {
        const act = isValidObjectId(id)
          ? await Acts.collection.findOne(
              { _id: new Types.ObjectId(id), practiceId },
              { projection: { name: 1, price: 1 } }
            )
          : null;
        cache.set(
          cacheKey,
          act && typeof act.name === "string" && typeof act.price === "number"
            ? { name: act.name, price: act.price }
            : null
        );
      }
      return cache.get(cacheKey) ?? null;
    };

    const cursor = Appointments.collection.find(
      {
        acts: {
          $elemMatch: {
            $or: [
              { name: { $not: { $type: "string" } } },
              { price: { $not: { $type: "number" } } },
            ],
          },
        },
      },
      { projection: { acts: 1, practiceId: 1 } }
    );

    for await (const appointment of cursor) {
      const acts = (appointment.acts ?? []) as StoredActEntry[];
      const practiceId = appointment.practiceId as string | undefined;
      let filled = 0;
      const completed: StoredActEntry[] = [];
      for (const entry of acts) {
        if (!lacksValues(entry)) {
          completed.push(entry);
          continue;
        }
        const act = practiceId ? await actOf(practiceId, entry.id) : null;
        if (!act) {
          result.entriesWithoutAct++;
          completed.push(entry);
          continue;
        }
        completed.push({
          ...entry,
          name: typeof entry.name === "string" ? entry.name : act.name,
          price: typeof entry.price === "number" ? entry.price : act.price,
        });
        filled++;
      }
      if (filled === 0) continue;
      const written = await Appointments.collection.updateOne(
        { _id: appointment._id, acts },
        { $set: { acts: completed } }
      );
      if (written.modifiedCount === 1) {
        result.appointmentsUpdated++;
        result.entriesFilled += filled;
      }
    }

    logger.info(
      `Act snapshot migration: ${result.entriesFilled} act entries of ${result.appointmentsUpdated} appointments given the act's name and price; ` +
        `${result.entriesWithoutAct} entries left as they are (act no longer exists in the practice)`
    );
    return result;
  };
