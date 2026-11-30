import AppliedMigration from "models/appliedMigrations";

import logger from "helpers/logger";

/**
 * Runs a one-off migration once per database: when `name` is not yet in the
 * `appliedmigrations` collection, runs `migrate`, then records `name` there.
 * Returns whether it ran.
 *
 * The record is written after the migration succeeded, so a failed run is
 * tried again at the next start. Two instances starting together may both
 * run it; the migrations given here are idempotent within one run, and the
 * second record (a duplicate `_id`) is ignored.
 */
export const runOnce = async (
  name: string,
  migrate: () => Promise<unknown>
): Promise<boolean> => {
  if (await AppliedMigration.exists({ _id: name })) return false;
  await migrate();
  try {
    await AppliedMigration.create({ _id: name, appliedAt: new Date() });
  } catch (error) {
    // Recorded concurrently by another instance: fine.
    if ((error as { code?: number }).code !== 11000) throw error;
  }
  logger.info(`Migration ${name} applied`);
  return true;
};
