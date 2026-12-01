/**
 * Dates and times of the Calendar page, in the practice's time zone, with
 * the platform only (`Intl`), whatever the browser's own zone is.
 *
 * A "date" is a local calendar date "YYYY-MM-DD" of the practice; a "clock
 * time" is minutes after local midnight; an "instant" is epoch milliseconds.
 * Date arithmetic on local dates uses UTC days (no zone involved).
 */

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** Whether `value` is a real "YYYY-MM-DD" date. */
export const isLocalDate = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  const match = DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  const back = new Date(Date.UTC(year, month - 1, day));
  return (
    back.getUTCFullYear() === year &&
    back.getUTCMonth() === month - 1 &&
    back.getUTCDate() === day
  );
};

const dayNumber = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day) / DAY;
};
const fromDayNumber = (days: number) =>
  new Date(days * DAY).toISOString().slice(0, 10);

/** `date` plus `days` days. */
export const addDays = (date: string, days: number) =>
  fromDayNumber(dayNumber(date) + days);

/** 0 = Sunday ... 6 = Saturday. */
export const weekdayOf = (date: string) =>
  new Date(dayNumber(date) * DAY).getUTCDay();

/** The Monday of the week of `date` (weeks start on Monday). */
export const mondayOf = (date: string) =>
  addDays(date, -((weekdayOf(date) + 6) % 7));

const formatters = new Map<string, Intl.DateTimeFormat>();
const partsFormatter = (timeZone: string) => {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
};

/** Whether the platform knows `timeZone`. */
export const isKnownTimeZone = (timeZone: unknown): timeZone is string => {
  if (typeof timeZone !== "string" || timeZone === "") return false;
  try {
    partsFormatter(timeZone);
    return true;
  } catch {
    return false;
  }
};

/** The local date and clock time of `instant` in `timeZone`. */
export const zonedParts = (instant: number, timeZone: string) => {
  const parts = Object.fromEntries(
    partsFormatter(timeZone)
      .formatToParts(new Date(instant))
      .map((part) => [part.type, part.value]),
  );
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);
  return { date, minutes, seconds: Number(parts.second) };
};

/** The local date of `instant` in `timeZone`. */
export const localDateOf = (instant: number, timeZone: string) =>
  zonedParts(instant, timeZone).date;

/** The UTC offset of `timeZone` at `instant`, in milliseconds (local minus UTC). */
export const offsetAt = (instant: number, timeZone: string) => {
  const { date, minutes, seconds } = zonedParts(instant, timeZone);
  const wall = dayNumber(date) * DAY + minutes * MINUTE + seconds * 1000;
  return wall - Math.floor(instant / 1000) * 1000;
};

/**
 * The instant of local `date` at clock time `minutes` in `timeZone` (1440 is
 * the next local midnight). A clock time that happens twice (clocks go back)
 * is its first occurrence; one that a clock change skips (clocks go forward)
 * is moved forward by the length of the gap (09:30 in a 02:00 to 03:00 gap
 * reads 03:30), as `Temporal`'s "compatible" choice does.
 */
export const zonedInstant = (
  date: string,
  minutes: number,
  timeZone: string,
) => {
  const wall = dayNumber(date) * DAY + minutes * MINUTE;
  // The offsets in use half a day before and after: at most one change between.
  const before = offsetAt(wall - DAY / 2, timeZone);
  const after = offsetAt(wall + DAY / 2, timeZone);
  const fits = (offset: number) => offsetAt(wall - offset, timeZone) === offset;
  const candidates = [wall - before, wall - after].filter((_, index) =>
    fits(index === 0 ? before : after),
  );
  if (candidates.length > 0) return Math.min(...candidates);
  return wall - before;
};

/** "Tuesday 2 December" of a local date. */
export const dayLabel = (date: string) => {
  const [, month, day] = date.split("-").map(Number);
  return `${WEEKDAY_NAMES[weekdayOf(date)]} ${day} ${MONTH_NAMES[month - 1]}`;
};

/** "Tue 2" of a local date (a week view's column heading). */
export const shortDayLabel = (date: string) =>
  `${WEEKDAY_NAMES[weekdayOf(date)].slice(0, 3)} ${Number(date.slice(8, 10))}`;

/** "09:05" for minutes after midnight (1440 reads 24:00). */
export const clockLabel = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** "09:05" of an instant in `timeZone`. */
export const timeOf = (instant: number, timeZone: string) =>
  clockLabel(zonedParts(instant, timeZone).minutes);

export type CalendarView = "day" | "week";

/** The local dates a view shows: the date itself, or Monday to Sunday of its week. */
export const viewDays = (view: CalendarView, date: string) => {
  if (view === "day") return [date];
  const monday = mondayOf(date);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
};

/**
 * The real instants a view covers: from the local midnight that starts its
 * first day to the local midnight after its last day (a day with a clock
 * change lasts 23 or 25 hours).
 */
export const viewRange = (
  view: CalendarView,
  date: string,
  timeZone: string,
) => {
  const days = viewDays(view, date);
  return {
    days,
    from: zonedInstant(days[0], 0, timeZone),
    to: zonedInstant(addDays(days[days.length - 1], 1), 0, timeZone),
  };
};

/** The date the Previous and Next buttons go to. */
export const stepDate = (view: CalendarView, date: string, direction: -1 | 1) =>
  addDays(date, direction * (view === "day" ? 1 : 7));

/** The heading of a view: "Tuesday 2 December 2026", or "30 November to 6 December 2026". */
export const viewHeading = (view: CalendarView, date: string) => {
  const year = (value: string) => value.slice(0, 4);
  if (view === "day") return `${dayLabel(date)} ${year(date)}`;
  const days = viewDays("week", date);
  const first = days[0];
  const last = days[6];
  const short = (value: string) =>
    `${Number(value.slice(8, 10))} ${MONTH_NAMES[Number(value.slice(5, 7)) - 1]}`;
  return year(first) === year(last)
    ? `${short(first)} to ${short(last)} ${year(last)}`
    : `${short(first)} ${year(first)} to ${short(last)} ${year(last)}`;
};

export { DAY, MINUTE };
