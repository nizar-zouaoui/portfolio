/**
 * What each day of the Calendar shows, worked out from the appointments, the
 * working hours and the time now: its open and closed time, its blocks with
 * their lanes, its free future half hours (the slots of the grid) and, for
 * the phone's list, its free stretches. Pure functions, unit-tested.
 */
import {
  CalendarAppointment,
  IAvailabilityExceptionBody,
  IAvailabilityRule,
} from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";

import {
  closedPeriodOf,
  Lane,
  layoutLanes,
  MIN_BLOCK_MINUTES,
  pieceOnDay,
  Range,
  Span,
  workingRanges,
} from "./calendarLayout";
import { zonedInstant } from "./calendarTime";

/** A slot is a half hour. */
export const SLOT_MINUTES = 30;

export type DayBlock = {
  appointment: CalendarAppointment;
  piece: Range;
  lane: Lane;
};

export type DayModel = {
  date: string;
  /** Working time, clipped to the span (the whole span when the hours are not known). */
  open: Range[];
  /** The rest of the span, drawn closed (none when the hours are not known). */
  closed: Range[];
  /** A day off (a closed period) or a weekday without working hours. */
  fullyClosed: boolean;
  /** "Closed" or "Closed: Training day", once on a fully closed day. */
  closedLabel?: string;
  /** The blocks, in time order. */
  blocks: DayBlock[];
};

const clip = (range: Range, span: Span): Range | null => {
  const start = Math.max(range.start, span.start);
  const end = Math.min(range.end, span.end);
  return end > start ? { start, end } : null;
};

/** The parts of `span` that `ranges` (sorted, not overlapping) leave out. */
export const complement = (ranges: Range[], span: Span): Range[] => {
  const out: Range[] = [];
  let cursor = span.start;
  for (const range of ranges) {
    if (range.start > cursor) out.push({ start: cursor, end: range.start });
    cursor = Math.max(cursor, range.end);
  }
  if (cursor < span.end) out.push({ start: cursor, end: span.end });
  return out;
};

/** One day of the grid. */
export const dayModel = ({
  date,
  span,
  timeZone,
  appointments,
  hoursKnown,
  rules,
  exceptions,
}: {
  date: string;
  span: Span;
  timeZone: string;
  appointments: CalendarAppointment[];
  hoursKnown: boolean;
  rules: IAvailabilityRule[];
  exceptions: IAvailabilityExceptionBody[];
}): DayModel => {
  const period = hoursKnown ? closedPeriodOf(exceptions, date) : undefined;
  const working = hoursKnown
    ? period
      ? []
      : workingRanges(rules, date)
          .map((range) => clip(range, span))
          .filter((range): range is Range => !!range)
    : [span];
  const fullyClosed = hoursKnown && working.length === 0;
  const shown = appointments
    .map((appointment) => ({
      appointment,
      piece: pieceOnDay(appointment, date, timeZone),
    }))
    .filter(
      (entry): entry is { appointment: CalendarAppointment; piece: Range } =>
        !!entry.piece,
    )
    .sort(
      (a, b) =>
        a.piece.start - b.piece.start || b.piece.end - a.piece.end,
    );
  const lanes = layoutLanes(shown.map((entry) => entry.piece));
  return {
    date,
    open: working,
    closed: hoursKnown ? complement(working, span) : [],
    fullyClosed,
    closedLabel: fullyClosed
      ? period?.reason
        ? `Closed: ${period.reason}`
        : "Closed"
      : undefined,
    blocks: shown.map((entry, index) => ({ ...entry, lane: lanes[index] })),
  };
};

const drawnEnd = (piece: Range) =>
  Math.max(piece.end, piece.start + MIN_BLOCK_MINUTES);

/**
 * The free future half hours of a day, as clock times: every half hour of
 * the span that starts after `now` and that no block covers. Closed time
 * has slots too (the dialog then warns: proposal f12-02a).
 */
export const slotStarts = (
  day: DayModel,
  span: Span,
  now: number,
  timeZone: string,
) => {
  const starts: number[] = [];
  for (
    let minutes = span.start;
    minutes + SLOT_MINUTES <= span.end;
    minutes += SLOT_MINUTES
  ) {
    if (zonedInstant(day.date, minutes, timeZone) <= now) continue;
    const covered = day.blocks.some(
      ({ piece }) =>
        piece.start < minutes + SLOT_MINUTES && drawnEnd(piece) > minutes,
    );
    if (!covered) starts.push(minutes);
  }
  return starts;
};

/** Whether a start falls outside the working hours (a closed day, or closed time). */
export const isOutsideHours = (day: DayModel | undefined, minutes: number) =>
  !!day &&
  (day.fullyClosed ||
    (day.closed.length > 0 &&
      !day.open.some(
        (range) => range.start <= minutes && minutes < range.end,
      )));

export type AgendaRow =
  | { kind: "block"; start: number; end: number; block: DayBlock }
  | { kind: "free"; start: number; end: number; outside?: boolean }
  | { kind: "closed"; start: number; end: number; label: string };

const ROW_ORDER = { closed: 0, block: 1, free: 2 } as const;

/**
 * The phone's list of a day, in time order: its blocks, the free stretches
 * of its working time after now (cancelled ones do not hold the time), and
 * the closed time between working ranges. A fully closed day shows one
 * closed row and, when it is not over, one free half hour outside the
 * working hours (proposal f12-02a).
 */
export const agendaRows = ({
  day,
  span,
  nowMinutes,
}: {
  day: DayModel;
  span: Span;
  /** Minutes now when the day is today, 1440 when it is over, else null. */
  nowMinutes: number | null;
}): AgendaRow[] => {
  const rows: AgendaRow[] = day.blocks.map((block) => ({
    kind: "block",
    start: block.piece.start,
    end: block.piece.end,
    block,
  }));
  const after =
    nowMinutes === null
      ? -Infinity
      : Math.ceil(nowMinutes / SLOT_MINUTES) * SLOT_MINUTES;
  if (day.fullyClosed) {
    rows.push({
      kind: "closed",
      start: span.start,
      end: span.end,
      label: day.closedLabel ?? "Closed",
    });
    const start = Math.max(span.start, after);
    if (start + SLOT_MINUTES <= span.end)
      rows.push({
        kind: "free",
        start,
        end: start + SLOT_MINUTES,
        outside: true,
      });
  } else {
    const busy = day.blocks
      .filter(
        ({ appointment }) =>
          appointment.status !== APPOINTMENT_STATUS.CANCELLED,
      )
      .map(({ piece }) => piece);
    for (const range of day.open) {
      let cursor = Math.max(range.start, after);
      for (const piece of busy) {
        if (piece.end <= cursor || piece.start >= range.end) continue;
        if (piece.start > cursor)
          rows.push({ kind: "free", start: cursor, end: piece.start });
        cursor = Math.max(cursor, piece.end);
      }
      if (cursor < range.end)
        rows.push({ kind: "free", start: cursor, end: range.end });
    }
    for (let index = 1; index < day.open.length; index += 1)
      rows.push({
        kind: "closed",
        start: day.open[index - 1].end,
        end: day.open[index].start,
        label: "Closed",
      });
  }
  return rows.sort(
    (a, b) => a.start - b.start || ROW_ORDER[a.kind] - ROW_ORDER[b.kind],
  );
};
