/**
 * Free appointment slots of one doctor for one act (build step 5a; slot
 * length per act, D45).
 *
 * A pure module: no database, no clock, no environment. Everything is passed
 * in, so every rule is unit-tested (slots.test.ts). It uses only the
 * platform: `Temporal` for the time zone's UTC offsets and their changes, and
 * `Intl` for the list of time zone names.
 *
 * There is no practice-wide slot length: the act decides. D below is the
 * act's `durationMinutes`. The rules, as implemented:
 *
 * 1. Working time. For each local date `d` of the asked range whose weekday
 *    has working ranges, a range [startTime, endTime) is the set of real
 *    instants whose local clock time on `d` is in it (times are on 5-minute
 *    clock times). In real time that is one interval, or two when clocks go
 *    back in the middle of it; on a day when clocks go forward it holds one
 *    hour less, and when they go back a repeated hour is worked twice.
 * 2. Free intervals. From each piece of working time, every appointment that
 *    blocks the doctor is removed: status BOOKED and (no `doctorId`, or the
 *    same `doctorId`). CANCELLED, NO_SHOW and COMPLETED never block, a
 *    COMPLETED appointment in the future included. What is left are the free
 *    intervals. A free interval that begins where an appointment ends begins
 *    at that end rounded up to the next 5-minute clock time (an appointment
 *    ending at 09:32 frees the doctor at 09:35; the UTC offsets in use are
 *    whole multiples of 5 minutes, so this is the same in real time).
 * 3. Start times. In each free interval [s, e) the start times are s, s + D,
 *    s + 2D, ... (in real time) for as long as the whole act fits:
 *    start + D <= e. (An act stored with a duration that is not a multiple
 *    of 5, from older data, steps by D rounded up to the next multiple of 5,
 *    so every start stays on a 5-minute clock time and two neighbouring
 *    times never share an index unit.) So appointments pack back to back from the start of the
 *    range, and after an appointment the times start again where it ends,
 *    leaving no hole in front of it. An act longer than a free interval gets
 *    nothing in it.
 * 4. Closed days. No start time on a local date within an exception (both
 *    ends included).
 * 5. Notice and horizon. A start time before now + minNoticeMinutes is
 *    skipped (the others of its interval keep their place, nothing moves),
 *    and no start time on a local date after (today in the time zone) +
 *    horizonDays.
 * 6. Result. UTC instants as ISO strings (`toISOString`), ascending, each
 *    once.
 *
 * Input that cannot describe a real week (an unknown time zone, a range not
 * on 5-minute clock times, overlapping or touching ranges of one weekday, a
 * date that does not exist, an appointment that ends before it starts...)
 * throws a `SlotInputError` naming the problem; it never returns a guess.
 */
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import {
  ACT_DURATION_LIMITS,
  BOOKING_LIMITS,
  TIME_STEP_MINUTES,
} from "@nizar-repo/medical-histories-types/models/availability";

/** Thrown for input the slot computation refuses. */
export class SlotInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SlotInputError";
  }
}

export type SlotRule = { weekday: number; startTime: string; endTime: string };
export type SlotClosedRange = { fromDate: string; toDate: string };
export type SlotAppointment = {
  startsAt: Date | string;
  endsAt: Date | string;
  status: string;
  doctorId?: string | null;
};

export type SlotInput = {
  /** IANA time zone of the practice. */
  timezone: string;
  minNoticeMinutes: number;
  horizonDays: number;
  /** The doctor's weekly working ranges (local clock times). */
  rules: SlotRule[];
  /** The doctor's closed periods (local dates, both included). */
  exceptions: SlotClosedRange[];
  /** Appointments of the practice that may overlap the range. */
  appointments: SlotAppointment[];
  /** The doctor the slots are for (account id). */
  doctorId: string;
  /** The act's duration: the length of a booking and the step between start times. */
  durationMinutes: number;
  /** First local date, "YYYY-MM-DD". */
  fromDate: string;
  /** How many local dates, from `fromDate` on. */
  days: number;
  /** The current instant. */
  now: Date;
};

const MINUTE = 60_000;
const STEP = TIME_STEP_MINUTES * MINUTE;
const DAY = 24 * 60 * MINUTE;
/** The widest UTC offset in use is 14 hours; one more for safety. */
const OFFSET_MARGIN = 15 * 60 * MINUTE;
/** At most this many local dates in one computation. */
export const SLOT_DAYS_MAX = 366;

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

let timeZones: Set<string> | undefined;
/** Whether `name` is a time zone of the platform's list (Intl.supportedValuesOf). */
export const isSupportedTimeZone = (name: unknown): name is string => {
  timeZones ??= new Set(Intl.supportedValuesOf("timeZone"));
  return typeof name === "string" && timeZones.has(name);
};

/** Minutes after midnight of an "HH:mm" clock time, or null. */
export const parseClockTime = (value: unknown): number | null => {
  if (typeof value !== "string") return null;
  const match = TIME.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

/** "HH:mm" for minutes after midnight (0 to 1439). */
export const formatClockTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** The days since 1970-01-01 of a real "YYYY-MM-DD" date, or null. */
export const parseLocalDate = (value: unknown): number | null => {
  if (typeof value !== "string") return null;
  const match = DATE.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const back = new Date(ms);
  if (
    back.getUTCFullYear() !== year ||
    back.getUTCMonth() !== month - 1 ||
    back.getUTCDate() !== day
  )
    return null;
  return ms / DAY;
};

/** "YYYY-MM-DD" of a day number (days since 1970-01-01). */
export const formatLocalDate = (dayNumber: number) =>
  new Date(dayNumber * DAY).toISOString().slice(0, 10);

/** The local date ("YYYY-MM-DD") of `instant` in `timezone`. */
export const localDateOf = (instant: Date, timezone: string) =>
  Temporal.Instant.fromEpochMilliseconds(instant.getTime())
    .toZonedDateTimeISO(timezone)
    .toPlainDate()
    .toString();

/**
 * Whether an appointment keeps `doctorId` from being booked: only BOOKED
 * appointments block; one without a doctor blocks every doctor of the
 * practice, one with a doctor blocks that doctor only.
 */
export const blocksDoctor = (appointment: SlotAppointment, doctorId: string) =>
  appointment.status === APPOINTMENT_STATUS.BOOKED &&
  (appointment.doctorId === undefined ||
    appointment.doctorId === null ||
    appointment.doctorId === "" ||
    appointment.doctorId === doctorId);

const isWholeNumber = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

type Interval = { start: number; end: number };
type Segment = Interval & { offset: number };

/**
 * The time zone's UTC offset over [from, to): consecutive pieces of real
 * time with one offset each, split at every offset change.
 */
const offsetSegments = (timezone: string, from: number, to: number): Segment[] => {
  const segments: Segment[] = [];
  let zoned = Temporal.Instant.fromEpochMilliseconds(from).toZonedDateTimeISO(timezone);
  let start = from;
  for (;;) {
    const offset = zoned.offsetNanoseconds / 1_000_000;
    const next = zoned.getTimeZoneTransition("next");
    const end = next ? next.epochMilliseconds : Infinity;
    if (end >= to) {
      segments.push({ start, end: to, offset });
      return segments;
    }
    segments.push({ start, end, offset });
    start = end;
    zoned = next!;
  }
};

/** The real instants whose local clock time is in [wallStart, wallEnd): merged intervals. */
const realIntervals = (wallStart: number, wallEnd: number, segments: Segment[]) => {
  const pieces = segments
    .map(({ start, end, offset }) => ({
      start: Math.max(start, wallStart - offset),
      end: Math.min(end, wallEnd - offset),
    }))
    .filter(({ start, end }) => start < end)
    .sort((a, b) => a.start - b.start);
  const merged: Interval[] = [];
  for (const piece of pieces) {
    const last = merged[merged.length - 1];
    if (last && piece.start <= last.end) last.end = Math.max(last.end, piece.end);
    else merged.push({ ...piece });
  }
  return merged;
};

type ParsedRule = { weekday: number; start: number; end: number };

const checkInput = (input: SlotInput) => {
  if (!input || typeof input !== "object") throw new SlotInputError("No input");
  const {
    timezone,
    minNoticeMinutes,
    horizonDays,
    durationMinutes,
    days,
    now,
    doctorId,
  } = input;
  if (!isSupportedTimeZone(timezone))
    throw new SlotInputError(`Unknown time zone: ${String(timezone)}`);
  if (
    !isWholeNumber(
      minNoticeMinutes,
      BOOKING_LIMITS.MIN_NOTICE_MINUTES_MIN,
      BOOKING_LIMITS.MIN_NOTICE_MINUTES_MAX
    )
  )
    throw new SlotInputError("minNoticeMinutes must be a whole number from 0 to 10080");
  if (
    !isWholeNumber(
      horizonDays,
      BOOKING_LIMITS.HORIZON_DAYS_MIN,
      BOOKING_LIMITS.HORIZON_DAYS_MAX
    )
  )
    throw new SlotInputError("horizonDays must be a whole number from 1 to 180");
  if (!isWholeNumber(durationMinutes, ACT_DURATION_LIMITS.MIN, ACT_DURATION_LIMITS.MAX))
    throw new SlotInputError("durationMinutes must be a whole number from 5 to 480");
  if (!isWholeNumber(days, 1, SLOT_DAYS_MAX))
    throw new SlotInputError(`days must be a whole number from 1 to ${SLOT_DAYS_MAX}`);
  if (!(now instanceof Date) || isNaN(now.getTime()))
    throw new SlotInputError("now must be a valid date");
  if (typeof doctorId !== "string" || doctorId === "")
    throw new SlotInputError("doctorId is required");
  const fromDay = parseLocalDate(input.fromDate);
  if (fromDay === null)
    throw new SlotInputError(`fromDate is not a date: ${String(input.fromDate)}`);

  if (!Array.isArray(input.rules)) throw new SlotInputError("rules must be a list");
  const rules: ParsedRule[] = input.rules.map((rule, index) => {
    const start = parseClockTime(rule?.startTime);
    const end = parseClockTime(rule?.endTime);
    if (!isWholeNumber(rule?.weekday, 0, 6))
      throw new SlotInputError(`rules[${index}]: weekday must be 0 to 6`);
    if (start === null || end === null)
      throw new SlotInputError(`rules[${index}]: times must be HH:mm`);
    if (end <= start)
      throw new SlotInputError(`rules[${index}]: the end must be after the start`);
    if (start % TIME_STEP_MINUTES !== 0 || end % TIME_STEP_MINUTES !== 0)
      throw new SlotInputError(
        `rules[${index}]: ${rule.startTime}-${rule.endTime} is not on ${TIME_STEP_MINUTES}-minute clock times`
      );
    return { weekday: rule.weekday, start, end };
  });
  for (let a = 0; a < rules.length; a++)
    for (let b = a + 1; b < rules.length; b++)
      if (
        rules[a].weekday === rules[b].weekday &&
        rules[a].start <= rules[b].end &&
        rules[b].start <= rules[a].end
      )
        throw new SlotInputError(
          `rules[${a}] and rules[${b}] overlap or touch on weekday ${rules[a].weekday}`
        );

  if (!Array.isArray(input.exceptions))
    throw new SlotInputError("exceptions must be a list");
  const closed = input.exceptions.map((range, index) => {
    const from = parseLocalDate(range?.fromDate);
    const to = parseLocalDate(range?.toDate);
    if (from === null || to === null)
      throw new SlotInputError(`exceptions[${index}]: dates must be YYYY-MM-DD`);
    if (to < from)
      throw new SlotInputError(`exceptions[${index}]: toDate is before fromDate`);
    return { from, to };
  });

  if (!Array.isArray(input.appointments))
    throw new SlotInputError("appointments must be a list");
  const busy = input.appointments
    .map((appointment, index) => {
      const start = new Date(appointment?.startsAt as Date).getTime();
      const end = new Date(appointment?.endsAt as Date).getTime();
      if (isNaN(start) || isNaN(end))
        throw new SlotInputError(`appointments[${index}]: invalid dates`);
      if (end <= start)
        throw new SlotInputError(`appointments[${index}]: ends before it starts`);
      return { appointment, start, end };
    })
    .filter(({ appointment }) => blocksDoctor(appointment, doctorId))
    .map(({ start, end }) => ({ start, end }))
    .sort((a, b) => a.start - b.start);

  return { fromDay, rules, closed, busy };
};

/** `instant` rounded up to the next 5-minute clock time (itself when on one). */
const roundUpToStep = (instant: number) => Math.ceil(instant / STEP) * STEP;

/**
 * The free intervals of one piece of working time: `working` minus the
 * blocking appointments `busy` (sorted by start). An interval that begins
 * where an appointment ends begins at that end rounded up to a 5-minute
 * clock time.
 */
const freeIntervals = (working: Interval, busy: Interval[]): Interval[] => {
  const free: Interval[] = [];
  let cursor = working.start;
  for (const appointment of busy) {
    if (appointment.end <= cursor || appointment.start >= working.end) continue;
    if (appointment.start > cursor) free.push({ start: cursor, end: appointment.start });
    cursor = Math.max(cursor, roundUpToStep(appointment.end));
    if (cursor >= working.end) return free;
  }
  if (cursor < working.end) free.push({ start: cursor, end: working.end });
  return free;
};

/**
 * The free start times of `doctorId` for an act of `durationMinutes`, on the
 * `days` local dates from `fromDate` on: UTC ISO strings, ascending, unique.
 * See the rules at the top of this file.
 */
export const computeFreeSlots = (input: SlotInput): string[] => {
  const { fromDay, rules, closed, busy } = checkInput(input);
  const { timezone, minNoticeMinutes, horizonDays, durationMinutes, days, now } = input;
  if (rules.length === 0) return [];

  const duration = durationMinutes * MINUTE;
  // Start times keep to 5-minute clock times even for an act stored with a
  // duration that is not a multiple of 5 (older data): the step is the
  // duration rounded up, the fit uses the real duration.
  const stepLength = roundUpToStep(duration);
  const earliest = now.getTime() + minNoticeMinutes * MINUTE;
  const lastDay = parseLocalDate(localDateOf(now, timezone))! + horizonDays;
  const segments = offsetSegments(
    timezone,
    fromDay * DAY - OFFSET_MARGIN,
    (fromDay + days) * DAY + OFFSET_MARGIN
  );

  const free = new Set<number>();
  for (let day = fromDay; day < fromDay + days && day <= lastDay; day++) {
    if (closed.some(({ from, to }) => day >= from && day <= to)) continue;
    // 1970-01-01 was a Thursday (4); 0 = Sunday.
    const weekday = (((day + 4) % 7) + 7) % 7;
    const midnight = day * DAY;
    for (const rule of rules) {
      if (rule.weekday !== weekday) continue;
      const working = realIntervals(
        midnight + rule.start * MINUTE,
        midnight + rule.end * MINUTE,
        segments
      );
      for (const piece of working)
        for (const interval of freeIntervals(piece, busy))
          for (let start = interval.start; start + duration <= interval.end; start += stepLength)
            if (start >= earliest) free.add(start);
    }
  }
  return [...free].sort((a, b) => a - b).map((ms) => new Date(ms).toISOString());
};

/** "Monday" ... for a weekday number (0 = Sunday), for messages. */
export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/**
 * At most this many units for one appointment: 50 hours of 5-minute units
 * (the same longest appointment as 200 units of the former shortest slot
 * length, 15 minutes).
 */
export const OCCUPIED_UNITS_MAX = 600;

/**
 * The start of every 5-minute unit (TIME_STEP_MINUTES, on 5-minute clock
 * times) that the appointment [startsAt, endsAt) occupies, ascending: from
 * the unit that holds `startsAt` to the last unit that starts before
 * `endsAt`. The UTC offsets in use are whole multiples of 5 minutes, so these
 * units are the same in every time zone. They are what the unique index
 * ONLINE_BOOKING_SLOTS_INDEX compares, so two racing online bookings that
 * overlap cannot both be stored.
 *
 * An online booking starts on a 5-minute clock time. An act whose duration
 * is not a multiple of 5 (stored before durations had to be), or a booking
 * the practice moved, may end or start inside a unit; then every unit it
 * touches is counted, so the index still sees each overlap with another
 * online booking. Back-to-back bookings share no unit when the first ends on
 * a 5-minute clock time.
 *
 * Throws a SlotInputError for an invalid date, an end not after the start,
 * or more than OCCUPIED_UNITS_MAX units.
 */
export const occupiedSlotStarts = (startsAt: Date, endsAt: Date): Date[] => {
  const start = startsAt.getTime();
  const end = endsAt.getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) throw new SlotInputError("Invalid date");
  if (end <= start) throw new SlotInputError("The end must be after the start");
  const first = Math.floor(start / STEP) * STEP;
  if (Math.ceil((end - first) / STEP) > OCCUPIED_UNITS_MAX)
    throw new SlotInputError(`More than ${OCCUPIED_UNITS_MAX} slot units`);
  const units: Date[] = [];
  for (let unit = first; unit < end; unit += STEP) units.push(new Date(unit));
  return units;
};
