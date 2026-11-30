/**
 * Free appointment slots of one doctor for one act (build step 5a).
 *
 * A pure module: no database, no clock, no environment. Everything is passed
 * in, so every rule is unit-tested (slots.test.ts). It uses only the
 * platform: `Temporal` for the time zone's UTC offsets and their changes, and
 * `Intl` for the list of time zone names.
 *
 * The rules, as implemented:
 *
 * 1. Candidates. For each local date `d` of the asked range whose weekday has
 *    working ranges, each range [startTime, endTime) offers the local clock
 *    times startTime, startTime + slotMinutes, ... (the slot grid, counted
 *    from midnight; ranges are on the grid, so these are too) that are before
 *    endTime.
 * 2. Real instants. A local clock time is turned into every real instant at
 *    which the clock of the time zone shows it on `d`:
 *    - a time that does not exist (skipped when clocks go forward) gives no
 *      slot;
 *    - a time that occurs twice (when clocks go back) gives one slot per real
 *      instant, so the doctor's longer working night is offered in full;
 *    - every other time gives exactly one instant, with the offset in force
 *      at that instant.
 * 3. Fit. The working range itself is the set of real instants whose local
 *    clock time on `d` is in [startTime, endTime). A slot [start, start +
 *    durationMinutes) must lie entirely inside that set, in real time. So an
 *    act longer than the range never fits, and on a day when clocks go
 *    forward a range holds one hour less.
 * 4. Closed days. No slot on a local date within an exception (both ends
 *    included).
 * 5. Appointments. No slot overlaps an appointment that blocks the doctor:
 *    status BOOKED and (no `doctorId`, or the same `doctorId`). Overlap is
 *    half-open, so back-to-back is free: a slot ending when an appointment
 *    starts, or starting when one ends, is offered. CANCELLED, NO_SHOW and
 *    COMPLETED never block, a COMPLETED appointment in the future included.
 * 6. Notice and horizon. A slot starts at or after now + minNoticeMinutes,
 *    and on a local date no later than (today in the time zone) +
 *    horizonDays. Both are about the start of the slot.
 * 7. Result. UTC instants as ISO strings (`toISOString`), ascending, each
 *    once.
 *
 * Input that cannot describe a real week (an unknown time zone, a slot
 * length that is not offered, a range off the grid, overlapping or touching
 * ranges of one weekday, a date that does not exist, an appointment that
 * ends before it starts...) throws a `SlotInputError` naming the problem; it
 * never returns a guess.
 */
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import {
  ACT_DURATION_LIMITS,
  BOOKING_LIMITS,
  SLOT_MINUTES_CHOICES,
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
  /** One of SLOT_MINUTES_CHOICES. */
  slotMinutes: number;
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
  /** The act's duration. */
  durationMinutes: number;
  /** First local date, "YYYY-MM-DD". */
  fromDate: string;
  /** How many local dates, from `fromDate` on. */
  days: number;
  /** The current instant. */
  now: Date;
};

const MINUTE = 60_000;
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

/**
 * Every real instant at which the local clock shows `wall` (a local date and
 * time written as if it were UTC, in ms): none, one, or two.
 */
const instantsOf = (wall: number, segments: Segment[]) =>
  segments
    .map(({ start, end, offset }) => ({ instant: wall - offset, start, end }))
    .filter(({ instant, start, end }) => instant >= start && instant < end)
    .map(({ instant }) => instant);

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
    slotMinutes,
    minNoticeMinutes,
    horizonDays,
    durationMinutes,
    days,
    now,
    doctorId,
  } = input;
  if (!isSupportedTimeZone(timezone))
    throw new SlotInputError(`Unknown time zone: ${String(timezone)}`);
  if (!(SLOT_MINUTES_CHOICES as readonly number[]).includes(slotMinutes))
    throw new SlotInputError(
      `slotMinutes must be one of ${SLOT_MINUTES_CHOICES.join(", ")}`
    );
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
    if (start % slotMinutes !== 0 || end % slotMinutes !== 0)
      throw new SlotInputError(
        `rules[${index}]: ${rule.startTime}-${rule.endTime} is not on the ${slotMinutes}-minute grid`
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
    .map(({ start, end }) => ({ start, end }));

  return { fromDay, rules, closed, busy };
};

/**
 * The free start times of `doctorId` for an act of `durationMinutes`, on the
 * `days` local dates from `fromDate` on: UTC ISO strings, ascending, unique.
 * See the rules at the top of this file.
 */
export const computeFreeSlots = (input: SlotInput): string[] => {
  const { fromDay, rules, closed, busy } = checkInput(input);
  const { timezone, slotMinutes, minNoticeMinutes, horizonDays, durationMinutes, days, now } =
    input;
  if (rules.length === 0) return [];

  const duration = durationMinutes * MINUTE;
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
      for (let time = rule.start; time < rule.end; time += slotMinutes)
        for (const start of instantsOf(midnight + time * MINUTE, segments)) {
          const end = start + duration;
          if (start < earliest) continue;
          if (!working.some((range) => start >= range.start && end <= range.end))
            continue;
          if (busy.some((appointment) => appointment.start < end && appointment.end > start))
            continue;
          free.add(start);
        }
    }
  }
  return [...free].sort((a, b) => a - b).map((ms) => new Date(ms).toISOString());
};

/**
 * The ranges of `rules` that are not on the grid of `slotMinutes`, as
 * "Monday 09:10-12:00" texts (for the 422 that refuses a new slot length).
 */
export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const rangesOffGrid = (rules: SlotRule[], slotMinutes: number) =>
  rules
    .filter((rule) => {
      const start = parseClockTime(rule.startTime);
      const end = parseClockTime(rule.endTime);
      return start === null || end === null || start % slotMinutes !== 0 || end % slotMinutes !== 0;
    })
    .map(
      (rule) =>
        `${WEEKDAY_NAMES[rule.weekday] ?? `weekday ${rule.weekday}`} ${rule.startTime}-${rule.endTime}`
    );

/** At most this many grid units for one appointment (24 hours of 15-minute units, and more). */
export const OCCUPIED_UNITS_MAX = 200;

/**
 * The start of every slot-grid unit that the appointment [startsAt, endsAt)
 * occupies, ascending: the grid of `slotMinutes` counted from local midnight
 * in `timezone` (the grid the free slots are on), from the unit that holds
 * `startsAt` to the last unit that starts before `endsAt`.
 *
 * For an online booking (always on the grid) that is `startsAt`, `startsAt`
 * + slotMinutes, ... for ceil(duration / slotMinutes) units; a practice may
 * move a booking off the grid, and then the units it touches are counted, so
 * the unique index still sees every overlap with another online booking.
 * Two appointments that share a unit overlap; back-to-back ones share none.
 *
 * Throws a SlotInputError for an unknown zone, a slot length not offered, an
 * invalid date, an end not after the start, or more than OCCUPIED_UNITS_MAX
 * units.
 */
export const occupiedSlotStarts = (
  startsAt: Date,
  endsAt: Date,
  slotMinutes: number,
  timezone: string
): Date[] => {
  if (!isSupportedTimeZone(timezone)) throw new SlotInputError(`Unknown time zone ${timezone}`);
  if (!(SLOT_MINUTES_CHOICES as readonly number[]).includes(slotMinutes))
    throw new SlotInputError(`Slot length ${slotMinutes} is not offered`);
  const start = startsAt.getTime();
  const end = endsAt.getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) throw new SlotInputError("Invalid date");
  if (end <= start) throw new SlotInputError("The end must be after the start");

  const local = Temporal.Instant.fromEpochMilliseconds(start).toZonedDateTimeISO(timezone);
  const intoUnit =
    ((local.hour * 60 + local.minute) % slotMinutes) * MINUTE +
    local.second * 1000 +
    local.millisecond;
  const units: Date[] = [];
  for (let unit = start - intoUnit; unit < end; unit += slotMinutes * MINUTE) {
    if (units.length >= OCCUPIED_UNITS_MAX)
      throw new SlotInputError(`More than ${OCCUPIED_UNITS_MAX} slot units`);
    units.push(new Date(unit));
  }
  return units;
};
