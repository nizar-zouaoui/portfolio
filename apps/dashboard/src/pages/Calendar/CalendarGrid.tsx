import { MouseEvent } from "react";

import {
  CalendarAppointment,
  IAvailabilityExceptionBody,
  IAvailabilityRule,
} from "@nizar-repo/medical-histories-types";

import {
  clickedStart,
  closedPeriodOf,
  layoutLanes,
  pieceOnDay,
  position,
  Range,
  Span,
  workingRanges,
} from "./calendarLayout";
import { CALENDAR_STATUS_LABELS, STATUS_BLOCK_CLASSES } from "./calendarStatus";
import {
  actsOf,
  blockName,
  patientNameOf,
  PatientRecord,
} from "./calendarText";
import { clockLabel, dayLabel, shortDayLabel, timeOf } from "./calendarTime";

/**
 * Height of one minute on the grid, in pixels: an hour is 96 px, so a
 * 30-minute block holds its three lines (time and status, patient, acts).
 */
export const PX_PER_MINUTE = 1.6;

export type GridProps = {
  days: string[];
  span: Span;
  timeZone: string;
  appointments: CalendarAppointment[];
  /** False when the account's working hours are not known (nothing is shaded closed). */
  hoursKnown: boolean;
  rules: IAvailabilityRule[];
  exceptions: IAvailabilityExceptionBody[];
  recordOf: (appointment: CalendarAppointment) => PatientRecord | undefined;
  today: string;
  onOpen: (appointment: CalendarAppointment) => void;
  /** Called with the start of a click on an empty future time; absent when creating is not allowed. */
  onCreate?: (startsAt: number) => void;
};

const hours = (span: Span) => {
  const marks: number[] = [];
  for (
    let minutes = Math.ceil(span.start / 60) * 60;
    minutes < span.end;
    minutes += 60
  )
    marks.push(minutes);
  return marks;
};

/**
 * The time grid: a time axis down the side and one column per day. Working
 * time is drawn open (plain), the rest and closed days hatched; each
 * appointment is a button from its start to its end, overlapping ones side
 * by side. A click on an empty time in the future starts a new appointment.
 */
const CalendarGrid = ({
  days,
  span,
  timeZone,
  appointments,
  hoursKnown,
  rules,
  exceptions,
  recordOf,
  today,
  onOpen,
  onCreate,
}: GridProps) => {
  const height = (span.end - span.start) * PX_PER_MINUTE;
  const marks = hours(span);
  const week = days.length > 1;

  const onColumnClick =
    (date: string) => (event: MouseEvent<HTMLDivElement>) => {
      if (!onCreate) return;
      const top = event.currentTarget.getBoundingClientRect().top;
      const startsAt = clickedStart(
        date,
        span,
        (event.clientY - top) / PX_PER_MINUTE,
        timeZone,
      );
      if (startsAt <= Date.now()) return;
      onCreate(startsAt);
    };

  return (
    <div className="unified-card relative overflow-x-auto">
      <div className={week ? "min-w-[760px]" : ""}>
        {/* Day headings */}
        <div
          className="grid border-b border-neutral-200 dark:border-neutral-700"
          style={{
            gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))`,
          }}
        >
          <div />
          {days.map((date) => {
            const closed = hoursKnown
              ? closedPeriodOf(exceptions, date)
              : undefined;
            return (
              <div
                key={date}
                className={`px-2 py-2 text-center border-l border-neutral-200 dark:border-neutral-700 ${
                  date === today
                    ? "text-primary-700 dark:text-primary-300"
                    : "text-gray-900 dark:text-white"
                }`}
              >
                <div className="font-semibold">
                  {week ? (
                    <span aria-hidden="true">{shortDayLabel(date)}</span>
                  ) : (
                    dayLabel(date)
                  )}
                  {week && <span className="sr-only">{dayLabel(date)}</span>}
                  {date === today && (
                    <span className="ml-1 text-xs font-normal">(today)</span>
                  )}
                </div>
                {closed && (
                  <div className="text-xs text-gray-600 dark:text-gray-300">
                    Closed{closed.reason ? `: ${closed.reason}` : ""}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Time axis and day columns */}
        <div
          className="grid"
          style={{
            gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))`,
          }}
        >
          <div className="relative" style={{ height }} aria-hidden="true">
            {marks.map((minutes) => (
              <span
                key={minutes}
                className="absolute right-2 -translate-y-1/2 text-xs text-gray-500 dark:text-gray-400"
                style={{ top: (minutes - span.start) * PX_PER_MINUTE }}
              >
                {clockLabel(minutes)}
              </span>
            ))}
          </div>

          {days.map((date) => {
            const closed = hoursKnown
              ? closedPeriodOf(exceptions, date)
              : undefined;
            const open: Range[] = !hoursKnown
              ? [span]
              : closed
                ? []
                : workingRanges(rules, date);
            const shown = appointments
              .map((appointment) => ({
                appointment,
                piece: pieceOnDay(appointment, date, timeZone),
              }))
              .filter(
                (
                  entry,
                ): entry is {
                  appointment: CalendarAppointment;
                  piece: Range;
                } => !!entry.piece,
              );
            const lanes = layoutLanes(shown.map((entry) => entry.piece));
            return (
              // A click on an empty time is a pointer shortcut only: the
              // keyboard way to start an appointment is the New appointment
              // button, and every block inside is a real button.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
              <div
                key={date}
                role="group"
                aria-label={`${dayLabel(date)}${closed ? `, closed${closed.reason ? `: ${closed.reason}` : ""}` : ""}`}
                data-date={date}
                onClick={onColumnClick(date)}
                className={`calendar-day relative border-l border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-900 ${
                  onCreate ? "cursor-pointer" : ""
                }`}
                style={{
                  height,
                  backgroundImage:
                    "repeating-linear-gradient(135deg, transparent 0 6px, rgb(128 128 128 / 0.12) 6px 8px)",
                }}
              >
                {open.map((range) => {
                  const { top, height: rangeHeight } = position(range, span);
                  return (
                    <div
                      key={`${range.start}-${range.end}`}
                      data-open-range={`${clockLabel(range.start)}-${clockLabel(range.end)}`}
                      className="absolute inset-x-0 bg-white dark:bg-neutral-800"
                      style={{ top: `${top}%`, height: `${rangeHeight}%` }}
                    />
                  );
                })}
                {marks.map((minutes) => (
                  <div
                    key={minutes}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 border-t border-neutral-200 dark:border-neutral-700"
                    style={{ top: (minutes - span.start) * PX_PER_MINUTE }}
                  />
                ))}
                {shown.map(({ appointment, piece }, index) => {
                  const { top, height: blockHeight } = position(piece, span);
                  const { lane, lanes: laneCount } = lanes[index];
                  const record = recordOf(appointment);
                  const start = new Date(appointment.startsAt).getTime();
                  const end = new Date(appointment.endsAt).getTime();
                  return (
                    <button
                      key={appointment._id}
                      type="button"
                      aria-label={blockName(appointment, timeZone, record)}
                      title={blockName(appointment, timeZone, record)}
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpen(appointment);
                      }}
                      className={`absolute overflow-hidden rounded-md border-l-4 px-1.5 py-px text-left text-[11px] leading-[14px] shadow-xs focus:outline-hidden focus:ring-2 focus:ring-primary-500 focus:z-10 ${STATUS_BLOCK_CLASSES[appointment.status]}`}
                      style={{
                        top: `${top}%`,
                        height: `${blockHeight}%`,
                        left: `calc(${(lane / laneCount) * 100}% + 2px)`,
                        width: `calc(${100 / laneCount}% - 4px)`,
                      }}
                    >
                      <span className="block truncate">
                        <span className="font-semibold">
                          {timeOf(start, timeZone)}-{timeOf(end, timeZone)}
                        </span>{" "}
                        <span className="italic">
                          {CALENDAR_STATUS_LABELS[appointment.status]}
                        </span>
                      </span>
                      <span className="block truncate font-medium">
                        {patientNameOf(appointment, record)}
                      </span>
                      <span className="block truncate">
                        {actsOf(appointment)}
                      </span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default CalendarGrid;
