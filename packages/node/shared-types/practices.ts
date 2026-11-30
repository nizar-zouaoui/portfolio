/**
 * The id of the first practice: the practice the practices API creates at its
 * first start (when its collection is empty), and the practice the auth API
 * places existing GOD and DOCTOR accounts and the seeded root account in.
 *
 * Fixed and well-known so that both APIs agree on it without calling each
 * other. A valid 24-hex ObjectId string.
 */
export const FIRST_PRACTICE_ID = "000000000000000000000001";

/** Name of the first practice when it is created; editable afterwards. */
export const FIRST_PRACTICE_NAME = "First practice";

/** True for a 24-character hexadecimal id (a MongoDB ObjectId as text). */
export const isPracticeId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-fA-F]{24}$/.test(value);
