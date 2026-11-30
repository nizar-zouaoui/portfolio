/**
 * Start-up migration of build step 5a, run after the practice migration:
 * every act stored without `durationMinutes` gets 30 (ACT_DURATION_LIMITS
 * .DEFAULT), and every act without `bookableOnline` gets false, so no
 * existing act becomes bookable online by itself.
 *
 * It filters on what it changes, so a second run changes nothing, and it
 * never deletes or otherwise changes an act. Appointments are left without
 * `doctorId`: nothing stored says which doctor an older appointment was with
 * (see the README); for free slots such an appointment blocks every doctor
 * of its practice.
 */
import { ACT_DURATION_LIMITS } from "@nizar-repo/medical-histories-types";
import Acts from "models/acts";

import logger from "helpers/logger";

export interface ActBookingMigrationResult {
  durationsSet: number;
  bookableFlagsSet: number;
}

export const migrateActBookingFields = async (): Promise<ActBookingMigrationResult> => {
  const durationsSet = (
    await Acts.collection.updateMany(
      { durationMinutes: { $exists: false } },
      { $set: { durationMinutes: ACT_DURATION_LIMITS.DEFAULT } }
    )
  ).modifiedCount;
  const bookableFlagsSet = (
    await Acts.collection.updateMany(
      { bookableOnline: { $exists: false } },
      { $set: { bookableOnline: false } }
    )
  ).modifiedCount;
  logger.info(
    `Act booking migration: ${durationsSet} durations set to ${ACT_DURATION_LIMITS.DEFAULT} minutes, ${bookableFlagsSet} acts marked not bookable online`
  );
  return { durationsSet, bookableFlagsSet };
};
