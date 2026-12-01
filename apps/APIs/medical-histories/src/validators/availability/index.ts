import {
  BOOKING_LIMITS,
  TIME_STEP_MINUTES,
} from "@nizar-repo/medical-histories-types";
import { body, param, query } from "express-validator";

import {
  isSupportedTimeZone,
  parseClockTime,
  parseLocalDate,
} from "helpers/slots";

/** A JSON number that is a whole number from min to max ("30" is refused). */
const wholeNumber = (min: number, max: number) => (value: unknown) =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

const isBoolean = (value: unknown) => typeof value === "boolean";

/** The earliest and latest local dates any route accepts. */
const FIRST_DAY = parseLocalDate("2000-01-01")!;
const LAST_DAY = parseLocalDate("2100-12-31")!;
const isLocalDate = (value: unknown) => {
  const day = parseLocalDate(value);
  return day !== null && day >= FIRST_DAY && day <= LAST_DAY;
};

export const TIMEZONE_MESSAGE = "Unknown time zone";
export const TIME_STEP_MESSAGE = `Times must be on ${TIME_STEP_MINUTES}-minute clock times (for example 09:00, 09:05, 09:10)`;
export const END_AFTER_START_MESSAGE = "The end must be after the start";
export const OVERLAP_MESSAGE =
  "Ranges of one day must not overlap or touch; join them into one range";
export const TO_DATE_MESSAGE = "The last day must not be before the first day";
export const EXCEPTION_LENGTH_MESSAGE = `A closed period covers at most ${BOOKING_LIMITS.EXCEPTION_DAYS_MAX} days`;

/** An "HH:mm" time on a 5-minute clock time (TIME_STEP_MINUTES). */
const isOnTimeStep = (value: unknown) => {
  const minutes = parseClockTime(value);
  return minutes === null || minutes % TIME_STEP_MINUTES === 0;
};

/**
 * PUT /booking-settings: every writable field, required. A `slotMinutes`
 * (gone with slot length per act) is not checked and never stored.
 */
export const putBookingSettingsValidator = [
  body("timezone", TIMEZONE_MESSAGE).custom(isSupportedTimeZone),
  body(
    "horizonDays",
    `How far ahead must be a whole number of days from ${BOOKING_LIMITS.HORIZON_DAYS_MIN} to ${BOOKING_LIMITS.HORIZON_DAYS_MAX}`
  ).custom(
    wholeNumber(BOOKING_LIMITS.HORIZON_DAYS_MIN, BOOKING_LIMITS.HORIZON_DAYS_MAX)
  ),
  body(
    "minNoticeMinutes",
    `Minimum notice must be a whole number of minutes from ${BOOKING_LIMITS.MIN_NOTICE_MINUTES_MIN} to ${BOOKING_LIMITS.MIN_NOTICE_MINUTES_MAX}`
  ).custom(
    wholeNumber(
      BOOKING_LIMITS.MIN_NOTICE_MINUTES_MIN,
      BOOKING_LIMITS.MIN_NOTICE_MINUTES_MAX
    )
  ),
  body(
    "cancellationDeadlineHours",
    `Cancellation deadline must be a whole number of hours from ${BOOKING_LIMITS.CANCELLATION_DEADLINE_HOURS_MIN} to ${BOOKING_LIMITS.CANCELLATION_DEADLINE_HOURS_MAX}`
  ).custom(
    wholeNumber(
      BOOKING_LIMITS.CANCELLATION_DEADLINE_HOURS_MIN,
      BOOKING_LIMITS.CANCELLATION_DEADLINE_HOURS_MAX
    )
  ),
  body("onlineBookingEnabled", "Online booking must be true or false").custom(
    isBoolean
  ),
];

type RawRule = { weekday?: unknown; startTime?: unknown; endTime?: unknown };

/** Whether rule `index` overlaps or touches another range of its weekday. */
const overlapsAnother = (value: unknown, { req, path }: { req: unknown; path: string }) => {
  const rules = (req as { body: { rules?: unknown } }).body.rules;
  if (!Array.isArray(rules)) return true;
  const index = Number(/^rules\[(\d+)\]/.exec(path)?.[1]);
  const rule = rules[index] as RawRule;
  const start = parseClockTime(rule?.startTime);
  const end = parseClockTime(rule?.endTime);
  if (start === null || end === null || end <= start) return true;
  return !rules.some((other: RawRule, otherIndex) => {
    if (otherIndex === index || other?.weekday !== rule.weekday) return false;
    const otherStart = parseClockTime(other?.startTime);
    const otherEnd = parseClockTime(other?.endTime);
    if (otherStart === null || otherEnd === null || otherEnd <= otherStart) return false;
    return start <= otherEnd && otherStart <= end;
  });
};

const endAfterStart = (value: unknown, { req, path }: { req: unknown; path: string }) => {
  const rules = (req as { body: { rules?: unknown } }).body.rules as RawRule[];
  const index = Number(/^rules\[(\d+)\]/.exec(path)?.[1]);
  const start = parseClockTime(rules?.[index]?.startTime);
  const end = parseClockTime(value);
  return start === null || end === null || end > start;
};

/**
 * PUT /availability/mine: `{ rules: [{ weekday, startTime, endTime }] }`,
 * times on 5-minute clock times.
 */
export const putAvailabilityValidator = [
  body("rules", `Rules must be a list of at most ${BOOKING_LIMITS.RULES_MAX} ranges`).isArray({
    max: BOOKING_LIMITS.RULES_MAX,
  }),
  body("rules.*", "Invalid range").isObject(),
  body("rules.*.weekday", "Weekday must be a whole number from 0 (Sunday) to 6").custom(
    wholeNumber(0, 6)
  ),
  body("rules.*.startTime", "Start must be a time HH:mm")
    .custom((value) => parseClockTime(value) !== null)
    .bail()
    .custom(isOnTimeStep)
    .withMessage(TIME_STEP_MESSAGE)
    .bail()
    .custom(overlapsAnother)
    .withMessage(OVERLAP_MESSAGE),
  body("rules.*.endTime", "End must be a time HH:mm")
    .custom((value) => parseClockTime(value) !== null)
    .bail()
    .custom(isOnTimeStep)
    .withMessage(TIME_STEP_MESSAGE)
    .bail()
    .custom(endAfterStart)
    .withMessage(END_AFTER_START_MESSAGE),
];

const dayOf = (value: unknown) => parseLocalDate(value);

/** POST /availability/mine/exceptions. */
export const postExceptionValidator = [
  body("fromDate", "First day must be a date YYYY-MM-DD").custom(isLocalDate),
  body("toDate", "Last day must be a date YYYY-MM-DD")
    .custom(isLocalDate)
    .bail()
    .custom((value, { req }) => {
      const from = dayOf(req.body.fromDate);
      return from === null || dayOf(value)! >= from;
    })
    .withMessage(TO_DATE_MESSAGE)
    .bail()
    .custom((value, { req }) => {
      const from = dayOf(req.body.fromDate);
      return from === null || dayOf(value)! - from + 1 <= BOOKING_LIMITS.EXCEPTION_DAYS_MAX;
    })
    .withMessage(EXCEPTION_LENGTH_MESSAGE),
  body(
    "reason",
    `Reason must be text of at most ${BOOKING_LIMITS.EXCEPTION_REASON_MAX} characters`
  )
    .optional()
    .isString()
    .bail()
    .trim()
    .isLength({ max: BOOKING_LIMITS.EXCEPTION_REASON_MAX }),
];

export const deleteExceptionValidator = [param("id", "Invalid Object ID").isMongoId()];

/** POST /booking-settings/suspension (the practices API only). */
export const postSuspensionValidator = [
  body("suspended", "suspended must be true or false").custom(isBoolean),
  body("changedAt", "changedAt must be an ISO date").custom(
    (value) =>
      typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}T/.test(value) &&
      !isNaN(new Date(value).getTime())
  ),
];

/**
 * GET /public/doctors/:doctorId/slots query. `from` (a date, default today
 * in the practice's time zone) and `days` (1 to 14, default 7) are checked
 * here (422); `actId` is not: a missing or malformed act answers the same
 * 404 as a hidden one.
 */
export const publicSlotsValidator = [
  query("from", "from must be a date YYYY-MM-DD").optional().custom(isLocalDate),
  query(
    "days",
    `days must be a whole number from 1 to ${BOOKING_LIMITS.PUBLIC_SLOT_DAYS_MAX}`
  )
    .optional()
    .custom(
      (value) =>
        typeof value === "string" &&
        /^\d{1,2}$/.test(value) &&
        Number(value) >= 1 &&
        Number(value) <= BOOKING_LIMITS.PUBLIC_SLOT_DAYS_MAX
    ),
];
