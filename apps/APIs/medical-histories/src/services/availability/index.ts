import { pick } from "@nizar-repo/custom-router/pick";
import {
  BOOKING_LIMITS,
  DEFAULT_BOOKING_SETTINGS,
  IAvailabilityExceptionBody,
  IAvailabilityRule,
  IBookingSettings,
  IBookingSettingsBody,
} from "@nizar-repo/medical-histories-types";
import createHttpError from "http-errors";
import AvailabilityExceptions from "models/availabilityExceptions";
import AvailabilityRules from "models/availabilityRules";
import BookingSettings from "models/bookingSettings";

import { localDateOf, parseClockTime } from "helpers/slots";

/*
 * Every function takes the caller's practice and, for hours and closed days,
 * the caller's account id as `doctorId`, both from the verified token. A
 * doctor only ever reads or changes its own hours and closed days; another
 * doctor's or another practice's closed day is answered like a missing one.
 */

/** The fields PUT /booking-settings writes. */
export const WRITABLE_SETTINGS_FIELDS = [
  "timezone",
  "horizonDays",
  "minNoticeMinutes",
  "cancellationDeadlineHours",
  "onlineBookingEnabled",
] as const;

/** The keys of a settings answer (an allow-list; nothing else is sent). */
export const SETTINGS_KEYS = [
  ...WRITABLE_SETTINGS_FIELDS,
  "practiceSuspended",
] as const;

type DuplicateKeyError = { code?: number };
const isDuplicateKey = (error: unknown) =>
  (error as DuplicateKeyError)?.code === 11000;

/** Runs `write` again once when a concurrent first insert won the unique index. */
const retryOnDuplicate = async <T>(write: () => Promise<T>): Promise<T> => {
  try {
    return await write();
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    return write();
  }
};

/**
 * A stored settings document, or the defaults, as the API answers it: only
 * SETTINGS_KEYS, so a field a document still carries from before (the
 * former `slotMinutes`, until the start-up migration removes it) is never
 * answered.
 */
export const toSettings = (stored?: Partial<IBookingSettings> | null): IBookingSettings => {
  const settings = { ...DEFAULT_BOOKING_SETTINGS };
  if (stored)
    for (const key of SETTINGS_KEYS)
      if (stored[key] !== undefined && stored[key] !== null)
        (settings as Record<string, unknown>)[key] = stored[key];
  return settings;
};

export const getBookingSettings = async (practiceId: string) =>
  toSettings(await BookingSettings.findOne({ practiceId }).lean());

const fieldError = (path: string, value: unknown, msg: string) =>
  createHttpError(422, {
    fields: [{ type: "field" as const, location: "body" as const, path, value, msg }],
  });

/**
 * Saves the practice's settings (every writable field; nothing else is
 * read, so a `slotMinutes` sent by an older page is ignored). Two first
 * saves at once: one inserts, the other updates.
 */
export const saveBookingSettings = async (
  practiceId: string,
  body: IBookingSettingsBody
) => {
  const fields = pick(body, WRITABLE_SETTINGS_FIELDS);
  const saved = await retryOnDuplicate(() =>
    BookingSettings.findOneAndUpdate(
      { practiceId },
      { $set: fields },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    ).lean()
  );
  return toSettings(saved);
};

/**
 * The practices API's call when an administrator suspends or reactivates
 * the practice. Applied only when `changedAt` is not older than the stored
 * one, so two status changes whose calls arrive out of order end with the
 * later one; the same call repeated changes nothing more. Creates the
 * settings document with the defaults when the practice has none.
 */
export const setPracticeSuspension = async (
  practiceId: string,
  suspended: boolean,
  changedAt: Date
) => {
  const write = () =>
    BookingSettings.findOneAndUpdate(
      {
        practiceId,
        $or: [
          { suspensionChangedAt: { $exists: false } },
          { suspensionChangedAt: null },
          { suspensionChangedAt: { $lte: changedAt } },
        ],
      },
      { $set: { practiceSuspended: suspended, suspensionChangedAt: changedAt } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    ).lean();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const saved = await write();
      return { practiceSuspended: saved!.practiceSuspended };
    } catch (error) {
      // The document exists with a newer change (the filter did not match
      // and the insert hit the unique practiceId), or a concurrent first
      // insert won: read again once, then keep what is stored.
      if (!isDuplicateKey(error)) throw error;
    }
  }
  return { practiceSuspended: (await getBookingSettings(practiceId)).practiceSuspended };
};

/** Ranges ordered by weekday, then start; only the three rule fields. */
const cleanRules = (rules: IAvailabilityRule[]) =>
  rules
    .map(({ weekday, startTime, endTime }) => ({ weekday, startTime, endTime }))
    .sort(
      (a, b) =>
        a.weekday - b.weekday ||
        parseClockTime(a.startTime)! - parseClockTime(b.startTime)!
    );

export const getMyRules = async (practiceId: string, doctorId: string) => {
  const week = await AvailabilityRules.findOne({ doctorId, practiceId }).lean();
  return { rules: cleanRules((week?.rules ?? []) as IAvailabilityRule[]) };
};

/**
 * Replaces the caller's whole week (one document write). The validator has
 * checked every range (times on 5-minute clock times, no overlap); nothing
 * is written when any range is refused.
 */
export const saveMyRules = async (
  practiceId: string,
  doctorId: string,
  rules: IAvailabilityRule[]
) => {
  const clean = cleanRules(rules);
  await retryOnDuplicate(() =>
    AvailabilityRules.findOneAndUpdate(
      { doctorId },
      { $set: { practiceId, rules: clean } },
      { upsert: true, runValidators: true }
    )
  );
  return { rules: clean };
};

/** How many closed periods a list answers at most, upcoming and past. */
export const EXCEPTIONS_LIST_UPCOMING_MAX = 500;
export const EXCEPTIONS_LIST_PAST_MAX = 50;

/**
 * The caller's closed periods: the upcoming ones (ending today or later, in
 * the practice's time zone) first, earliest first; then the most recent past
 * ones, latest first.
 */
export const getMyExceptions = async (
  practiceId: string,
  doctorId: string,
  now: Date = new Date()
) => {
  const { timezone } = await getBookingSettings(practiceId);
  const today = localDateOf(now, timezone);
  const [upcoming, past] = await Promise.all([
    AvailabilityExceptions.find({ practiceId, doctorId, toDate: { $gte: today } })
      .sort({ fromDate: 1, _id: 1 })
      .limit(EXCEPTIONS_LIST_UPCOMING_MAX)
      .lean(),
    AvailabilityExceptions.find({ practiceId, doctorId, toDate: { $lt: today } })
      .sort({ fromDate: -1, _id: -1 })
      .limit(EXCEPTIONS_LIST_PAST_MAX)
      .lean(),
  ]);
  return [...upcoming, ...past];
};

export const EXCEPTIONS_MAX_MESSAGE = `At most ${EXCEPTIONS_LIST_UPCOMING_MAX} upcoming closed periods`;

export const addMyException = async (
  practiceId: string,
  doctorId: string,
  body: IAvailabilityExceptionBody,
  now: Date = new Date()
) => {
  const { timezone } = await getBookingSettings(practiceId);
  const upcoming = await AvailabilityExceptions.countDocuments({
    practiceId,
    doctorId,
    toDate: { $gte: localDateOf(now, timezone) },
  });
  if (upcoming >= EXCEPTIONS_LIST_UPCOMING_MAX)
    throw fieldError("fromDate", body.fromDate, EXCEPTIONS_MAX_MESSAGE);
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  const created = await AvailabilityExceptions.create({
    practiceId,
    doctorId,
    fromDate: body.fromDate,
    toDate: body.toDate,
    ...(reason && { reason: reason.slice(0, BOOKING_LIMITS.EXCEPTION_REASON_MAX) }),
  });
  return created.toObject();
};

export const deleteMyException = async (
  practiceId: string,
  doctorId: string,
  id: string
) => {
  const deleted = await AvailabilityExceptions.findOneAndDelete({
    _id: id,
    practiceId,
    doctorId,
  });
  if (!deleted) throw createHttpError(404, "Closed period not found");
};
