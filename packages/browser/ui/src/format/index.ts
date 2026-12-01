/**
 * Formatting shared by both apps, so every page writes counts, dates, times
 * and prices the same way:
 *
 * - date "3 Dec 2026", with weekday "Thu 3 Dec 2026"
 * - time "09:00" (24-hour)
 * - date and time "Thu 3 Dec 2026, 09:00"
 * - birth date (a calendar date, no time zone) "17 Apr 1990"
 * - price "40 DT", "40.500 DT": one currency for the whole app, CURRENCY.
 *
 * Instants are shown in `timeZone` when it is given (the practice's zone),
 * otherwise in the browser's. Month and weekday names are fixed English
 * abbreviations, so "Sep" never becomes "Sept" with another ICU version.
 */

/** "1 patient", "11 patients": a count with its noun. */
export const countLabel = (
  count: number,
  singular: string,
  plural = `${singular}s`,
) => `${count} ${count === 1 ? singular : plural}`;

/* ---------------------------------------------------------------- prices */

/** The one currency of the app: the Tunisian dinar, written after the amount. */
export const CURRENCY = {
  code: "TND",
  symbol: "DT",
  /** A dinar has 1000 millimes: up to three decimals. */
  decimals: 3,
} as const;

const wholeAmount = new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: 0,
});
const fractionalAmount = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: CURRENCY.decimals,
  maximumFractionDigits: CURRENCY.decimals,
});

/** "40 DT", "40.500 DT", "1,200 DT": whole amounts without decimals, others with three. */
export const formatPrice = (amount: number) => {
  if (!Number.isFinite(amount)) return `- ${CURRENCY.symbol}`;
  const rounded =
    Math.round(amount * 10 ** CURRENCY.decimals) / 10 ** CURRENCY.decimals;
  const text = Number.isInteger(rounded)
    ? wholeAmount.format(rounded)
    : fractionalAmount.format(rounded);
  return `${text} ${CURRENCY.symbol}`;
};

/* ------------------------------------------------------- dates and times */

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const WEEKDAYS: Record<string, string> = {
  Mon: "Mon",
  Tue: "Tue",
  Wed: "Wed",
  Thu: "Thu",
  Fri: "Fri",
  Sat: "Sat",
  Sun: "Sun",
};

type Parts = {
  year: number;
  month: number;
  day: number;
  weekday: string;
  hour: string;
  minute: string;
};

const partsOf = (
  value: Date | string | number,
  timeZone?: string,
): Parts | null => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-GB", {
      ...(timeZone && { timeZone }),
      year: "numeric",
      month: "numeric",
      day: "numeric",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
  } catch {
    return null;
  }
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((entry) => entry.type === type)?.value ?? "";
  return {
    year: Number(part("year")),
    month: Number(part("month")),
    day: Number(part("day")),
    weekday: WEEKDAYS[part("weekday").slice(0, 3)] ?? part("weekday"),
    hour: part("hour"),
    minute: part("minute"),
  };
};

const dayMonthYear = ({
  day,
  month,
  year,
}: Pick<Parts, "day" | "month" | "year">) =>
  `${day} ${MONTHS[month - 1]} ${year}`;

/** "3 Dec 2026". */
export const formatDate = (
  value: Date | string | number,
  timeZone?: string,
) => {
  const parts = partsOf(value, timeZone);
  return parts ? dayMonthYear(parts) : String(value);
};

/** "Thu 3 Dec 2026". */
export const formatDateWithWeekday = (
  value: Date | string | number,
  timeZone?: string,
) => {
  const parts = partsOf(value, timeZone);
  return parts ? `${parts.weekday} ${dayMonthYear(parts)}` : String(value);
};

/** "09:00" (24-hour). */
export const formatTime = (
  value: Date | string | number,
  timeZone?: string,
) => {
  const parts = partsOf(value, timeZone);
  return parts ? `${parts.hour}:${parts.minute}` : String(value);
};

/** "Thu 3 Dec 2026, 09:00". */
export const formatDateTime = (
  value: Date | string | number,
  timeZone?: string,
) => {
  const parts = partsOf(value, timeZone);
  return parts
    ? `${parts.weekday} ${dayMonthYear(parts)}, ${parts.hour}:${parts.minute}`
    : String(value);
};

/**
 * "17 Apr 1990": a calendar date ("1990-04-17", or a date-time whose day is
 * meant as written) shown as it is, with no time zone shift.
 */
export const formatBirthDate = (value: Date | string | undefined | null) => {
  if (value === undefined || value === null || value === "") return "";
  const text = value instanceof Date ? value.toISOString() : value;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (!match) return String(value);
  return dayMonthYear({
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  });
};

/* ------------------------------------------------------ long day labels */

const LONG_WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const LONG_MONTHS = [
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

const localDateParts = (date: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  if (!match) return null;
  const [year, month, day] = [
    Number(match[1]),
    Number(match[2]),
    Number(match[3]),
  ];
  return {
    year,
    month,
    day,
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
  };
};

/**
 * "3 December" (or "3 December 2026" with `year`) of a local date
 * ("YYYY-MM-DD", already in the practice's zone, so no time zone applies).
 */
export const formatDayMonth = (
  date: string,
  { year = false }: { year?: boolean } = {},
) => {
  const parts = localDateParts(date);
  if (!parts) return date;
  const text = `${parts.day} ${LONG_MONTHS[parts.month - 1]}`;
  return year ? `${text} ${parts.year}` : text;
};

/**
 * The long wording of a day, the same in the calendar and on the doctor's
 * page: "Thursday 3 December", or "Thursday 3 December 2026" with `year`.
 * `date` is a local date ("YYYY-MM-DD").
 */
export const formatLongDay = (
  date: string,
  { year = false }: { year?: boolean } = {},
) => {
  const parts = localDateParts(date);
  if (!parts) return date;
  return `${LONG_WEEKDAYS[parts.weekday]} ${formatDayMonth(date, { year })}`;
};
