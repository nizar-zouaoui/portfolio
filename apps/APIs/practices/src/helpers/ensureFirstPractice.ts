import { PRACTICE_STATUS } from "@nizar-repo/practices-types";
import {
  FIRST_PRACTICE_ID,
  FIRST_PRACTICE_NAME,
} from "@nizar-repo/shared-types/practices";
import Practices from "models/practices";
import { createPractice } from "services/practices";

import logger from "helpers/logger";

export type FirstPracticeResult = "created" | "exists" | "not-needed";

/**
 * Start-up step: when the practices collection is empty, creates the first
 * practice with the fixed id FIRST_PRACTICE_ID, the name "First practice" and
 * status ACTIVE (the accounts the auth API places in it point to that id).
 *
 * Idempotent: once any practice exists nothing happens. Safe when two
 * instances start together: both may see an empty collection, but only one
 * insert of that fixed id succeeds; the other one's duplicate-id error is
 * expected and ignored.
 *
 * Builds the collection's indexes first, so the unique slug index exists
 * before the first insert.
 */
export const ensureFirstPractice = async (): Promise<FirstPracticeResult> => {
  await Practices.init();
  if (await Practices.exists({})) return "not-needed";

  try {
    await createPractice(
      { name: FIRST_PRACTICE_NAME, status: PRACTICE_STATUS.ACTIVE },
      { _id: FIRST_PRACTICE_ID }
    );
  } catch (error) {
    if ((error as { code?: number }).code === 11000 &&
      (await Practices.exists({ _id: FIRST_PRACTICE_ID }))) {
      logger.info("First practice was created by another instance");
      return "exists";
    }
    throw error;
  }
  logger.info(`First practice created (${FIRST_PRACTICE_ID})`);
  return "created";
};
