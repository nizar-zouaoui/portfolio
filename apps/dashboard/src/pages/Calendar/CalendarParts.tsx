/**
 * The Calendar's parts (`dn-calendar`), drawn as the approved markup of
 * `docs/design/previews/Calendar.html` with the stylesheet's classes. They
 * only draw what they are given: the page (Calendar.tsx) works out the days,
 * blocks, slots and states, and the gallery (gallery/) draws the preview's
 * instances with the same parts.
 *
 * Positions are numbers without units in inline custom properties, read by
 * the stylesheet: half hours from the first hour (`--dn-cal-start`,
 * `--dn-cal-length`), lanes (`--dn-cal-lane`, `--dn-cal-lanes`), hours for
 * the hour labels and half hours for the now line (`--dn-cal-at`).
 */
import React from "react";

import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import {
  AppointmentStatusBadge,
  Button,
  Icon,
  IconButton,
  LoaderInline,
  SegmentedControl,
  Switch,
} from "@nizar-repo/ui";

import { STATUS_CLASS } from "./calendarText";
import { CalendarView } from "./calendarTime";

const cx = (...names: (string | false | null | undefined)[]) =>
  names.filter(Boolean).join(" ");

/** A number for a custom property: at most three decimals, no trailing zeros. */
const calNumber = (value: number) => String(Number(value.toFixed(3)));

/** An inline style of custom properties (React writes them as they are). */
const vars = (entries: [string, number | string | undefined][]) =>
  Object.fromEntries(
    entries
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => [
        name,
        typeof value === "number" ? calNumber(value) : value,
      ]),
  ) as React.CSSProperties;

/* ------------------------------------------------------------- the card */

/** The card: a section named by its range heading (or by `aria-label`). */
export const CalendarCard = ({
  phone = false,
  labelledBy,
  label,
  children,
}: {
  phone?: boolean;
  labelledBy?: string;
  label?: string;
  children: React.ReactNode;
}) => (
  <section
    className={cx("dn-calendar", phone && "dn-calendar--phone")}
    aria-labelledby={labelledBy}
    aria-label={label}
  >
    {children}
  </section>
);

const VIEW_OPTIONS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
] as const;

/**
 * The toolbar. Desktop: Today, Previous and Next, the range heading, then
 * Day | Week and the small "Show cancelled" switch. Phone: two rows
 * (Previous, range, Next; Today and Day | Week); the switch has its own row.
 */
export const CalendarToolbar = ({
  view,
  range,
  rangeId,
  phone = false,
  showCancelled,
  onToday,
  onPrevious,
  onNext,
  onView,
  onShowCancelled,
}: {
  view: CalendarView;
  range: string;
  rangeId: string;
  phone?: boolean;
  showCancelled: boolean;
  onToday: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onView: (view: CalendarView) => void;
  onShowCancelled: (on: boolean) => void;
}) => {
  const unit = view === "week" ? "week" : "day";
  const size = phone ? "lg" : "md";
  const previous = (
    <IconButton
      label={`Previous ${unit}`}
      icon="chevron-left"
      variant="outline"
      size={size}
      onClick={onPrevious}
    />
  );
  const next = (
    <IconButton
      label={`Next ${unit}`}
      icon="chevron-right"
      variant="outline"
      size={size}
      onClick={onNext}
    />
  );
  const today = (
    <Button type="button" variant="secondary" size={size} onClick={onToday}>
      Today
    </Button>
  );
  const heading = (
    <h2 className="dn-calendar__range" id={rangeId} aria-live="polite">
      {range}
    </h2>
  );
  const segmented = (
    <SegmentedControl
      label="View"
      options={VIEW_OPTIONS}
      value={view}
      onChange={onView}
      size={size}
    />
  );
  if (phone)
    return (
      <div className="dn-calendar__toolbar">
        <div className="dn-calendar__toolbar-row">
          {previous}
          {heading}
          {next}
        </div>
        <div className="dn-calendar__toolbar-row">
          {today}
          {segmented}
        </div>
      </div>
    );
  return (
    <div className="dn-calendar__toolbar">
      <div className="dn-calendar__nav">
        {today}
        {previous}
        {next}
      </div>
      {heading}
      <div className="dn-calendar__controls">
        {segmented}
        <Switch
          label="Show cancelled"
          size="sm"
          checked={showCancelled}
          onCheckedChange={onShowCancelled}
        />
      </div>
    </div>
  );
};

const LEGEND: [string | undefined, string][] = [
  [undefined, "Open (your working hours)"],
  ["closed", "Closed"],
  ["booked", "Booked"],
  ["completed", "Completed"],
  ["noshow", "No-show"],
  ["cancelled", "Cancelled"],
];

/** The legend: open and closed time, the four statuses, the online mark. */
export const CalendarLegend = () => (
  <ul className="dn-calendar__legend" aria-label="Legend">
    {LEGEND.map(([swatch, words]) => (
      <li key={words} className="dn-calendar__legend-item">
        <span
          className={cx(
            "dn-calendar__swatch",
            swatch && `dn-calendar__swatch--${swatch}`,
          )}
          aria-hidden="true"
        ></span>
        {words}
      </li>
    ))}
    <li className="dn-calendar__legend-item">
      <Icon name="calendar-check" size="sm" />
      Booked online
    </li>
  </ul>
);

/** The one message between the toolbar (and legend) and the grid. */
export const CalendarBand = ({
  center = false,
  children,
}: {
  center?: boolean;
  children: React.ReactNode;
}) => (
  <div className={cx("dn-calendar__band", center && "dn-calendar__band--center")}>
    {children}
  </div>
);

/** The band's loading line. */
export const CalendarLoading = () => (
  <LoaderInline>Loading the appointments...</LoaderInline>
);

/** The band's empty line ("No appointments this week."). */
export const CalendarEmpty = ({ children }: { children: React.ReactNode }) => (
  <p className="dn-calendar__empty" role="status">
    <Icon name="calendar" />
    {children}
  </p>
);

/** The helper sentence under the grid. */
export const CalendarFooter = ({ phone = false }: { phone?: boolean }) => (
  <p className="dn-calendar__footer">
    <Icon name="info" />
    <span>
      {phone
        ? "Tap a free time to start a new appointment there."
        : "Click an empty time in the future to start a new appointment there."}
    </span>
  </p>
);

/* ------------------------------------------------------------- the grid */

export type DayHead = {
  key: string;
  weekday: string;
  /** The day's number; left out in the preview's demo columns. */
  date?: string;
  past?: boolean;
  today?: boolean;
};

/**
 * The scrolling grid: the head (corner and one header per day), then the
 * hour column and the day columns (`children`, CalendarDay elements).
 */
export const CalendarGrid = ({
  label,
  hours,
  firstHour,
  heads,
  colMin,
  nowAt,
  nowLabel,
  onKeyDown,
  children,
}: {
  /** The scroll region's name ("Week of Mon 14 Dec to Sun 20 Dec"). */
  label: string;
  /** How many hours the grid shows. */
  hours: number;
  /** The first hour (8 for 08:00); null leaves out the hour labels. */
  firstHour: number | null;
  heads: DayHead[];
  /** The narrowest day column before the grid scrolls ("96px"). */
  colMin?: string;
  /** The now pill's place, in half hours from the first hour. */
  nowAt?: number;
  nowLabel?: string;
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  children: React.ReactNode;
}) => {
  const labels: string[] = [];
  if (firstHour !== null)
    for (let index = 0; index <= hours; index += 1)
      labels.push(`${String(firstHour + index).padStart(2, "0")}:00`);
  return (
    // A scrolling region is focusable so the keyboard can scroll it (the guideline's rule).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the scroll box takes focus so a keyboard can scroll it sideways.
    <div className="dn-calendar__scroll" role="region" aria-label={label} tabIndex={0}>
      <div
        className="dn-calendar__grid"
        style={vars([
          ["--dn-cal-hours", hours],
          ["--dn-cal-days", heads.length],
          ["--dn-cal-col-min", colMin],
        ])}
      >
        <div className="dn-calendar__head" aria-hidden="true">
          <div className="dn-calendar__corner"></div>
          {heads.map((head) => (
            <div
              key={head.key}
              className={cx(
                "dn-calendar__dayhead",
                head.past && "dn-calendar__dayhead--past",
              )}
              aria-current={head.today ? "date" : undefined}
            >
              <span className="dn-calendar__weekday">{head.weekday}</span>
              {head.date !== undefined && (
                <span className="dn-calendar__date">{head.date}</span>
              )}
            </div>
          ))}
        </div>
        {/* Keys move between the blocks and slots inside (roving focus); each is a button. */}
        {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- the arrow keys of the buttons inside bubble here. */}
        <div className="dn-calendar__body" onKeyDown={onKeyDown}>
          <div className="dn-calendar__hours" aria-hidden="true">
            {labels.map((text, index) => (
              <span
                key={text}
                className="dn-calendar__hour"
                style={vars([["--dn-cal-at", index]])}
              >
                {text}
              </span>
            ))}
            {nowAt !== undefined && (
              <span
                className="dn-calendar__now-label"
                style={vars([["--dn-cal-at", nowAt.toFixed(3)]])}
              >
                {nowLabel}
              </span>
            )}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
};

/** One day column: a group named by its long date, in time order inside. */
export const CalendarDay = ({
  label,
  children,
}: {
  label: string;
  children?: React.ReactNode;
}) => (
  <div className="dn-calendar__day" role="group" aria-label={label}>
    {children}
  </div>
);

/** Closed time (outside the working hours, or a closed day). */
export const CalendarClosed = ({
  start,
  length,
}: {
  start: number;
  length: number;
}) => (
  <div
    className="dn-calendar__closed"
    style={vars([
      ["--dn-cal-start", start],
      ["--dn-cal-length", length],
    ])}
  ></div>
);

/** "Closed" once on a whole closed day ("Closed: Training day"). */
export const CalendarClosedLabel = ({ children }: { children: React.ReactNode }) => (
  <span className="dn-calendar__closed-label">{children}</span>
);

/** A skeleton block while the appointments load. */
export const CalendarBone = ({ start, length }: { start: number; length: number }) => (
  <span
    className="dn-calendar__bone"
    style={vars([
      ["--dn-cal-start", start],
      ["--dn-cal-length", length],
    ])}
  ></span>
);

/** The now line across today (under the blocks). */
export const CalendarNow = ({ at }: { at: number }) => (
  <div
    className="dn-calendar__now"
    style={vars([["--dn-cal-at", at.toFixed(3)]])}
    aria-hidden="true"
  ></div>
);

const Mark = () => (
  <Icon name="calendar-check" className="dn-calendar__event-mark" />
);

export type CalendarEventProps = {
  status: APPOINTMENT_STATUS;
  /** "grid" (week), "wide" (day view) or "inline" (the phone's list). */
  kind?: "grid" | "wide" | "inline";
  /** Half hours from the first hour, and the length in half hours (grid and wide). */
  start?: number;
  length?: number;
  lane?: number;
  lanes?: number;
  /** 30 minutes or less: one line in the week. */
  short?: boolean;
  /** "09:00" and "09:30". */
  from: string;
  to: string;
  name: string;
  act: string;
  online?: boolean;
  /** Its Appointment dialog is open. */
  selected?: boolean;
  /** The full name: "Tue 15 Dec, 09:00 to 09:30, Leila Trabelsi, Filling, Booked". */
  label: string;
  /** A static state of the previews (`is-hover`, `is-focus`). */
  className?: string;
  tabIndex?: number;
  onClick?: () => void;
};

/** One appointment: a button that opens its Appointment dialog. */
export const CalendarEvent = React.forwardRef<HTMLButtonElement, CalendarEventProps>(
  (
    {
      status,
      kind = "grid",
      start,
      length,
      lane,
      lanes,
      short = false,
      from,
      to,
      name,
      act,
      online = false,
      selected = false,
      label,
      className,
      tabIndex,
      onClick,
    },
    ref,
  ) => {
    const inline = kind === "inline";
    const wide = kind === "wide";
    const badge = <AppointmentStatusBadge status={status} />;
    let inner: React.ReactNode;
    if (inline)
      inner = (
        <>
          <span className="dn-calendar__event-main">
            <span className="dn-calendar__event-name">
              {name}
              {online && <Mark />}
            </span>
            <span className="dn-calendar__event-act">{act}</span>
          </span>
          {badge}
        </>
      );
    else if (wide)
      inner = (
        <>
          <span className="dn-calendar__event-time">
            <span className="dn-calendar__event-clock">
              {from} to {to}
            </span>
          </span>
          <span className="dn-calendar__event-main">
            <span className="dn-calendar__event-name">{name}</span>
            <span className="dn-calendar__event-act">{act}</span>
            {online && <Mark />}
          </span>
          {badge}
        </>
      );
    else if (short)
      inner = (
        <>
          <span className="dn-calendar__event-time">
            <span className="dn-calendar__event-clock">{from}</span>
          </span>
          <span className="dn-calendar__event-name">{name}</span>
          {online && <Mark />}
        </>
      );
    else
      inner = (
        <>
          <span className="dn-calendar__event-time">
            <span className="dn-calendar__event-clock">
              {from} to {to}
            </span>
            {online && <Mark />}
          </span>
          <span className="dn-calendar__event-name">{name}</span>
          <span className="dn-calendar__event-act">{act}</span>
        </>
      );
    return (
      <button
        ref={ref}
        type="button"
        className={cx(
          "dn-calendar__event",
          `dn-calendar__event--${STATUS_CLASS[status]}`,
          short && !inline && "dn-calendar__event--short",
          wide && "dn-calendar__event--wide",
          inline && "dn-calendar__event--inline",
          selected && "is-selected",
          className,
        )}
        style={
          inline
            ? undefined
            : vars([
                ["--dn-cal-start", start],
                ["--dn-cal-length", length],
                ["--dn-cal-lane", lanes && lanes > 1 ? lane : undefined],
                ["--dn-cal-lanes", lanes && lanes > 1 ? lanes : undefined],
              ])
        }
        aria-haspopup="dialog"
        aria-expanded={selected}
        aria-label={label}
        title={inline ? undefined : label}
        tabIndex={tabIndex}
        onClick={onClick}
      >
        {inner}
      </button>
    );
  },
);
CalendarEvent.displayName = "CalendarEvent";

export type CalendarSlotProps = {
  /** Half hours from the first hour. */
  start: number;
  /** "10:30". */
  time: string;
  /** "New appointment, Thursday 17 December at 10:30". */
  label: string;
  /** Day view: the words in full, no tooltip. */
  wide?: boolean;
  /** Where the tooltip opens (week); false leaves it out. */
  tooltip?: "bottom" | "top" | false;
  /** In the last column: the tooltip ends at the slot's right edge. */
  end?: boolean;
  /** Static states of the previews (`is-hover`); `tooltipClassName` (`is-open`). */
  className?: string;
  tooltipClassName?: string;
  tabIndex?: number;
  onClick?: () => void;
};

/** A free future half hour: a button that starts a new appointment there. */
export const CalendarSlot = React.forwardRef<HTMLButtonElement, CalendarSlotProps>(
  (
    {
      start,
      time,
      label,
      wide = false,
      tooltip = "bottom",
      end = false,
      className,
      tooltipClassName,
      tabIndex,
      onClick,
    },
    ref,
  ) => (
    <button
      ref={ref}
      type="button"
      className={cx(
        "dn-calendar__slot",
        end && "dn-calendar__slot--end",
        className,
      )}
      style={vars([["--dn-cal-start", start]])}
      aria-label={label}
      tabIndex={tabIndex}
      onClick={onClick}
    >
      <Icon name="plus" />
      <span>{wide ? `New appointment at ${time}` : time}</span>
      {!wide && tooltip && (
        <span
          className={cx(
            "dn-tooltip",
            `dn-tooltip--${tooltip}`,
            tooltipClassName,
          )}
          aria-hidden="true"
        >
          New appointment at {time}
        </span>
      )}
    </button>
  ),
);
CalendarSlot.displayName = "CalendarSlot";

/* ---------------------------------------------------------- the phone */

/** The strip of the week's seven days. */
export const CalendarStrip = ({ children }: { children: React.ReactNode }) => (
  <ul className="dn-calendar__strip" aria-label="Days of the week">
    {children}
  </ul>
);

/** One day of the strip: picks the day the list shows. */
export const CalendarStripDay = ({
  weekday,
  date,
  count,
  label,
  past = false,
  today = false,
  picked = false,
  onClick,
}: {
  weekday: string;
  date: string;
  /** The appointments' count, empty for none or a closed day. */
  count: string;
  /** "Tuesday 15 December, today, 5 appointments". */
  label: string;
  past?: boolean;
  today?: boolean;
  picked?: boolean;
  onClick?: () => void;
}) => (
  <li>
    <button
      type="button"
      className={cx(
        "dn-calendar__strip-day",
        past && "dn-calendar__strip-day--past",
      )}
      aria-pressed={picked}
      aria-current={today ? "date" : undefined}
      aria-label={label}
      onClick={onClick}
    >
      <span className="dn-calendar__strip-weekday">{weekday}</span>
      <span className="dn-calendar__strip-date">{date}</span>
      <span className="dn-calendar__strip-count">{count}</span>
    </button>
  </li>
);

/** The phone's own "Show cancelled" row. */
export const CalendarSwitchRow = ({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (on: boolean) => void;
}) => (
  <div className="dn-calendar__switch-row">
    <Switch
      label="Show cancelled"
      checked={checked}
      onCheckedChange={onCheckedChange}
    />
  </div>
);

/** The picked day's heading and its line ("4 appointments · open 09:00 to 13:00"). */
export const CalendarAgendaHead = ({
  title,
  meta,
  headingLevel = 3,
  action,
}: {
  title: string;
  meta: string;
  headingLevel?: 2 | 3;
  action?: React.ReactNode;
}) => {
  const Heading = headingLevel === 2 ? "h2" : "h3";
  return (
    <div className="dn-calendar__agenda-head">
      {action ? (
        <div>
          <Heading className="dn-calendar__agenda-title">{title}</Heading>
          <p className="dn-calendar__agenda-meta">{meta}</p>
        </div>
      ) : (
        <>
          <Heading className="dn-calendar__agenda-title">{title}</Heading>
          <p className="dn-calendar__agenda-meta">{meta}</p>
        </>
      )}
      {action}
    </div>
  );
};

/** The picked day as a list in time order. */
export const CalendarAgenda = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <ol className="dn-calendar__agenda" aria-label={label}>
    {children}
  </ol>
);

/** One row of the list: its times, then an appointment, a free time or closed time. */
export const CalendarAgendaItem = ({
  from,
  to,
  children,
}: {
  from: string;
  to: string;
  children: React.ReactNode;
}) => (
  <li className="dn-calendar__agenda-item">
    <span className="dn-calendar__agenda-time">
      {from}
      <span className="dn-calendar__agenda-end">{to}</span>
    </span>
    {children}
  </li>
);

/** A free stretch: "New appointment", "30 min". */
export const CalendarFree = ({
  label,
  meta,
  onClick,
}: {
  label: string;
  meta: string;
  onClick?: () => void;
}) => (
  <button type="button" className="dn-calendar__free" aria-label={label} onClick={onClick}>
    <Icon name="plus" />
    <span>New appointment</span>
    <span className="dn-calendar__free-meta">{meta}</span>
  </button>
);

/** Closed time in the list ("Closed", "Closed: Training day"). */
export const CalendarAgendaClosed = ({ children }: { children: React.ReactNode }) => (
  <span className="dn-calendar__agenda-closed">
    <span
      className="dn-calendar__swatch dn-calendar__swatch--closed"
      aria-hidden="true"
    ></span>
    {children}
  </span>
);
