/**
 * Where things go on the Calendar's time grid: the span of clock times the
 * grid covers, the open (working) and closed parts of each day, each
 * appointment's block (top, height, and its lane when appointments overlap),
 * and the time a click on an empty spot means. Pure functions, unit-tested.
 *
 * The grid is a wall clock: a day column runs from `span.start` to
 * `span.end` local minutes. A block starts at its local start time and is as
 * tall as it lasts in real time (on a clock-change day the two differ).
 */
import {
  CalendarAppointment,
  IAvailabilityExceptionBody,
  IAvailabilityRule,
} from "@nizar-repo/medical-histories-types";

import {
  addDays,
  MINUTE,
  weekdayOf,
  zonedInstant,
  zonedParts,
} from "./calendarTime";

/** The span shown when the shown days have no working hours: 08:00 to 18:00. */
export const DEFAULT_SPAN = { start: 8 * 60, end: 18 * 60 } as const;
/** The margin around the working hours, in minutes. */
export const SPAN_MARGIN_MINUTES = 60;
/** Clicks and the New appointment button start on a multiple of this many minutes. */
export const START_STEP_MINUTES = 5;
/** The shortest a block is drawn, in minutes (so a 5-minute one stays clickable). */
export const MIN_BLOCK_MINUTES = 15;

export type Span = { start: number; end: number };
export type Range = { start: number; end: number };

const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

/** The working ranges of a local date (by its weekday), in minutes, by start. */
export const workingRanges = (
  rules: IAvailabilityRule[],
  date: string,
): Range[] =>
  rules
    .filter((rule) => rule.weekday === weekdayOf(date))
    .map((rule) => ({
      start: minutesOf(rule.startTime),
      end: minutesOf(rule.endTime),
    }))
    .filter((range) => range.end > range.start)
    .sort((a, b) => a.start - b.start);

/** The closed period that holds `date` (both ends included), if any. */
export const closedPeriodOf = (
  exceptions: IAvailabilityExceptionBody[],
  date: string,
) =>
  exceptions.find((period) => period.fromDate <= date && date <= period.toDate);

/**
 * The clock times one day column holds of an appointment (or null when it is
 * not on that day): its local start (0 when it began the day before) and its
 * end (start plus its real duration, cut at 1440 when it goes on the next
 * day).
 */
export const pieceOnDay = (
  appointment: Pick<CalendarAppointment, "startsAt" | "endsAt">,
  date: string,
  timeZone: string,
): Range | null => {
  const start = new Date(appointment.startsAt).getTime();
  const end = new Date(appointment.endsAt).getTime();
  const dayStart = zonedInstant(date, 0, timeZone);
  const dayEnd = zonedInstant(addDays(date, 1), 0, timeZone);
  if (!(start < dayEnd && end > dayStart)) return null;
  const from = Math.max(start, dayStart);
  const to = Math.min(end, dayEnd);
  const startMinutes =
    start <= dayStart ? 0 : zonedParts(from, timeZone).minutes;
  const endMinutes =
    end >= dayEnd
      ? 1440
      : Math.min(1440, startMinutes + Math.round((to - from) / MINUTE));
  return { start: startMinutes, end: Math.max(endMinutes, startMinutes) };
};

const floorHour = (minutes: number) => Math.floor(minutes / 60) * 60;
const ceilHour = (minutes: number) => Math.ceil(minutes / 60) * 60;

/**
 * The clock times the grid covers for the shown days: their working hours
 * with SPAN_MARGIN_MINUTES around, on whole hours, widened to every
 * appointment shown (nothing is ever cut off); DEFAULT_SPAN when no shown day
 * has working hours. Never beyond 00:00 to 24:00.
 */
export const gridSpan = (
  days: string[],
  rules: IAvailabilityRule[],
  pieces: Range[] = [],
): Span => {
  const ranges = days.flatMap((date) => workingRanges(rules, date));
  let start: number = DEFAULT_SPAN.start;
  let end: number = DEFAULT_SPAN.end;
  if (ranges.length > 0) {
    start = floorHour(
      Math.min(...ranges.map((range) => range.start)) - SPAN_MARGIN_MINUTES,
    );
    end = ceilHour(
      Math.max(...ranges.map((range) => range.end)) + SPAN_MARGIN_MINUTES,
    );
  }
  for (const piece of pieces) {
    start = Math.min(start, floorHour(piece.start));
    end = Math.max(end, ceilHour(piece.end));
  }
  return { start: Math.max(0, start), end: Math.min(1440, end) };
};

/** Top and height of a range on the grid, in percent of the span. */
export const position = (range: Range, span: Span) => {
  const length = span.end - span.start;
  const start = Math.max(range.start, span.start);
  const end = Math.max(
    Math.min(range.end, span.end),
    Math.min(start + MIN_BLOCK_MINUTES, span.end),
  );
  return {
    top: ((start - span.start) / length) * 100,
    height: ((end - start) / length) * 100,
  };
};

export type Lane = { lane: number; lanes: number };

/**
 * Side-by-side lanes for overlapping pieces: pieces that overlap (directly
 * or through others) form a group; in a group each piece takes the first
 * lane free at its start, and every piece of the group shares the group's
 * number of lanes. Pieces that only touch (one ends when the next starts)
 * do not overlap. Each piece is drawn at least MIN_BLOCK_MINUTES long, so
 * pieces closer than that are laid side by side too. Answers one lane per
 * piece, in the order given.
 */
export const layoutLanes = (pieces: Range[]): Lane[] => {
  const drawnEnd = (piece: Range) =>
    Math.max(piece.end, piece.start + MIN_BLOCK_MINUTES);
  const order = pieces
    .map((piece, index) => ({ piece, index }))
    .sort(
      (a, b) =>
        a.piece.start - b.piece.start || drawnEnd(b.piece) - drawnEnd(a.piece),
    );
  const result: Lane[] = pieces.map(() => ({ lane: 0, lanes: 1 }));
  let group: number[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;
  const closeGroup = () => {
    for (const index of group) result[index].lanes = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  for (const { piece, index } of order) {
    if (piece.start >= groupEnd) closeGroup();
    let lane = laneEnds.findIndex((end) => end <= piece.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(drawnEnd(piece));
    } else laneEnds[lane] = drawnEnd(piece);
    result[index].lane = lane;
    group.push(index);
    groupEnd = Math.max(
      groupEnd === -Infinity ? piece.start : groupEnd,
      drawnEnd(piece),
    );
  }
  closeGroup();
  return result;
};

/**
 * The start a click at `offsetMinutes` below the top of a day column means:
 * that clock time rounded to the nearest START_STEP_MINUTES, as an instant
 * in `timeZone`.
 */
export const clickedStart = (
  date: string,
  span: Span,
  offsetMinutes: number,
  timeZone: string,
) => {
  const raw = span.start + offsetMinutes;
  const rounded = Math.round(raw / START_STEP_MINUTES) * START_STEP_MINUTES;
  const minutes = Math.min(
    Math.max(rounded, span.start),
    span.end - START_STEP_MINUTES,
  );
  return zonedInstant(date, minutes, timeZone);
};

/** `instant` rounded up to the next START_STEP_MINUTES (itself when on one). */
export const nextStepStart = (instant: number) => {
  const step = START_STEP_MINUTES * MINUTE;
  return Math.ceil(instant / step) * step;
};
