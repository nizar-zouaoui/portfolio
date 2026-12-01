import { CALENDAR_LIMITS } from "@nizar-repo/medical-histories-types";
import { query } from "express-validator";
import { isIsoDateTime } from "validators/bookings";

const DAY = 24 * 60 * 60 * 1000;

export const CALENDAR_FROM_MESSAGE = "from must be an ISO date-time with a zone";
export const CALENDAR_TO_MESSAGE = "to must be an ISO date-time with a zone";
export const CALENDAR_ORDER_MESSAGE = "to must be after from";
export const CALENDAR_RANGE_MESSAGE = `The range spans at most ${CALENDAR_LIMITS.RANGE_DAYS_MAX} days`;

/**
 * An ISO date-time with a zone whose date and time exist (the platform's
 * parser rolls "02-30" over to March, which is refused here).
 */
export const isCalendarInstant = (value: unknown) => {
  if (!isIsoDateTime(value)) return false;
  const [year, month, day, hour, minute] = (value as string).match(/\d+/g)!.map(Number);
  const back = new Date(Date.UTC(year, month - 1, day));
  return (
    back.getUTCFullYear() === year &&
    back.getUTCMonth() === month - 1 &&
    back.getUTCDate() === day &&
    hour <= 23 &&
    minute <= 59
  );
};

/** `to` is after `from` (when both are valid; each is checked on its own first). */
const isAfterFrom = (value: unknown, { req }: { req: unknown }) => {
  const { from } = (req as { query: { from?: unknown } }).query;
  if (!isIsoDateTime(from) || !isIsoDateTime(value)) return true;
  return new Date(value as string).getTime() > new Date(from as string).getTime();
};

/** [from, to) spans at most CALENDAR_LIMITS.RANGE_DAYS_MAX days. */
const isWithinMaxRange = (value: unknown, { req }: { req: unknown }) => {
  const { from } = (req as { query: { from?: unknown } }).query;
  if (!isIsoDateTime(from) || !isIsoDateTime(value)) return true;
  return (
    new Date(value as string).getTime() - new Date(from as string).getTime() <=
    CALENDAR_LIMITS.RANGE_DAYS_MAX * DAY
  );
};

/**
 * GET /appointments/calendar: `from` and `to`, each one ISO date-time text
 * with a zone (an array or an object is refused), `to` after `from`, at most
 * CALENDAR_LIMITS.RANGE_DAYS_MAX days apart. Nothing else is read: the
 * practice is the token's.
 */
export const getCalendarValidator = [
  query("from", CALENDAR_FROM_MESSAGE).custom(isCalendarInstant),
  query("to", CALENDAR_TO_MESSAGE)
    .custom(isCalendarInstant)
    .bail()
    .custom(isAfterFrom)
    .withMessage(CALENDAR_ORDER_MESSAGE)
    .bail()
    .custom(isWithinMaxRange)
    .withMessage(CALENDAR_RANGE_MESSAGE),
];
