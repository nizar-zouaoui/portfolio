import {
  DEFAULT_BOOKING_SETTINGS,
  IAvailabilityRule,
  IBookingSettings,
  IBookingSettingsBody,
  TIME_STEP_MINUTES,
} from "@nizar-repo/medical-histories-types";

/**
 * What the Online booking switch does, in two sentences: patients book free
 * times at once (build step 5b), and the practice finds those bookings on the
 * Online bookings page.
 */
export const ONLINE_BOOKING_EXPLANATION =
  "When this is on, patients see the free times of your practice's doctors on their public pages and can pick one to be booked at once.";
export const ONLINE_BOOKING_WHERE =
  "Their bookings appear under Online bookings with the patient's name, birth date and phone number, and you can cancel them there.";

/** The weekdays in the order the page shows them (Monday first); 0 = Sunday. */
export const WEEKDAYS = [
  { weekday: 1, name: "Monday" },
  { weekday: 2, name: "Tuesday" },
  { weekday: 3, name: "Wednesday" },
  { weekday: 4, name: "Thursday" },
  { weekday: 5, name: "Friday" },
  { weekday: 6, name: "Saturday" },
  { weekday: 0, name: "Sunday" },
] as const;

export const weekdayName = (weekday: number) =>
  WEEKDAYS.find((day) => day.weekday === weekday)?.name ?? `Day ${weekday}`;

const pad = (value: number) => String(value).padStart(2, "0");

/** "HH:mm" for minutes after midnight. */
export const formatTime = (minutes: number) =>
  `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** Minutes after midnight of "HH:mm", or NaN. */
export const minutesOf = (time: string) => {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
};

/**
 * The step of the times the Working hours page offers. The API accepts any
 * 5-minute clock time (TIME_STEP_MINUTES); a stored time that is not on this
 * step is still shown and kept.
 */
export const PICKER_STEP_MINUTES = 15;

/** Every `stepMinutes` of a day, counted from midnight: 00:00 to the last before 24:00. */
export const dayTimes = (stepMinutes: number = PICKER_STEP_MINUTES) => {
  const times: string[] = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += stepMinutes)
    times.push(formatTime(minutes));
  return times;
};

/** The choices of a time select: the offered times, plus `current` when it is not one of them. */
export const timeChoices = (
  current: string,
  stepMinutes: number = PICKER_STEP_MINUTES,
) =>
  [
    ...new Set([...dayTimes(stepMinutes), ...(current ? [current] : [])]),
  ].sort();

export type Range = { startTime: string; endTime: string };
/** The week as the page edits it: the ranges of each weekday. */
export type WeekForm = Record<number, Range[]>;

export const emptyWeek = (): WeekForm =>
  Object.fromEntries(WEEKDAYS.map(({ weekday }) => [weekday, []]));

export const toWeekForm = (rules: IAvailabilityRule[] = []): WeekForm => {
  const week = emptyWeek();
  for (const { weekday, startTime, endTime } of rules)
    week[weekday]?.push({ startTime, endTime });
  for (const day of Object.values(week))
    day.sort((a, b) => minutesOf(a.startTime) - minutesOf(b.startTime));
  return week;
};

/**
 * The PUT body's list, in page order, with where each entry came from (so an
 * API error on `rules[n]` can be shown on its row).
 */
export const toRules = (week: WeekForm) => {
  const rules: IAvailabilityRule[] = [];
  const origin: { weekday: number; index: number }[] = [];
  for (const { weekday } of WEEKDAYS)
    (week[weekday] ?? []).forEach((range, index) => {
      rules.push({
        weekday,
        startTime: range.startTime,
        endTime: range.endTime,
      });
      origin.push({ weekday, index });
    });
  return { rules, origin };
};

/** The key of a range's error: "weekday.index". */
export const rangeKey = (weekday: number, index: number) =>
  `${weekday}.${index}`;

/**
 * The page's own checks, the API's rules: the end after the start, both on
 * 5-minute clock times, and no two ranges of a day overlapping or touching.
 */
export const checkWeek = (week: WeekForm) => {
  const errors: Record<string, string> = {};
  for (const { weekday } of WEEKDAYS) {
    const ranges = week[weekday] ?? [];
    ranges.forEach((range, index) => {
      const start = minutesOf(range.startTime);
      const end = minutesOf(range.endTime);
      if (isNaN(start) || isNaN(end))
        errors[rangeKey(weekday, index)] = "Choose a start and an end";
      else if (end <= start)
        errors[rangeKey(weekday, index)] = "The end must be after the start";
      else if (start % TIME_STEP_MINUTES !== 0 || end % TIME_STEP_MINUTES !== 0)
        errors[rangeKey(weekday, index)] =
          `Times must be on ${TIME_STEP_MINUTES}-minute clock times`;
      else if (
        ranges.some((other, otherIndex) => {
          if (otherIndex === index) return false;
          const otherStart = minutesOf(other.startTime);
          const otherEnd = minutesOf(other.endTime);
          return start <= otherEnd && otherStart <= end;
        })
      )
        errors[rangeKey(weekday, index)] =
          "Ranges of one day must not overlap or touch; join them into one range";
    });
  }
  return errors;
};

/**
 * A new range after the day's last one, on the page's 15-minute step (or
 * 09:00 to 12:00 on an empty day).
 */
export const nextRange = (ranges: Range[]): Range => {
  const step = PICKER_STEP_MINUTES;
  const last = ranges[ranges.length - 1];
  if (!last) return { startTime: "09:00", endTime: "12:00" };
  // The last time the page offers before midnight.
  const lastTime = 24 * 60 - step;
  const afterBreak = Math.ceil((minutesOf(last.endTime) + 60) / step) * step;
  const start = Math.min(afterBreak, lastTime - step);
  const end = Math.min(start + 2 * 60, lastTime);
  return { startTime: formatTime(start), endTime: formatTime(end) };
};

/** The API's field errors of a PUT /availability/mine, keyed by range. */
export const apiRangeErrors = (
  error: unknown,
  origin: { weekday: number; index: number }[],
) => {
  const fields =
    (
      error as {
        response?: { data?: { fields?: { path?: string; msg?: string }[] } };
      } | null
    )?.response?.data?.fields ?? [];
  const errors: Record<string, string> = {};
  if (!Array.isArray(fields)) return errors;
  for (const { path, msg } of fields) {
    const match = /^rules\[(\d+)\]/.exec(String(path ?? ""));
    const from = match ? origin[Number(match[1])] : undefined;
    if (from)
      errors[rangeKey(from.weekday, from.index)] ??= String(
        msg ?? "Invalid range",
      );
  }
  return errors;
};

/**
 * The platform's time zones grouped by their region ("Africa", "Europe"...),
 * for a grouped select. Falls back to the default zone where the browser has
 * no list.
 */
export const timeZoneGroups = (current?: string) => {
  const supported =
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf("timeZone")
      : [DEFAULT_BOOKING_SETTINGS.timezone];
  const zones = new Set(supported);
  if (current) zones.add(current);
  const groups = new Map<string, string[]>();
  for (const zone of [...zones].sort()) {
    const region = zone.includes("/")
      ? zone.slice(0, zone.indexOf("/"))
      : "Other";
    groups.set(region, [...(groups.get(region) ?? []), zone]);
  }
  return [...groups.entries()].map(([region, names]) => ({
    region,
    zones: names,
  }));
};

/** The field errors of an API 422 for the given form fields. */
export const apiFieldErrors = <Name extends string>(
  error: unknown,
  names: readonly Name[],
) => {
  const fields =
    (
      error as {
        response?: { data?: { fields?: { path?: string; msg?: string }[] } };
      } | null
    )?.response?.data?.fields ?? [];
  if (!Array.isArray(fields)) return [];
  return fields.flatMap(({ path, msg }) =>
    (names as readonly string[]).includes(String(path))
      ? [{ name: path as Name, message: String(msg ?? "Invalid value") }]
      : [],
  );
};

/** The form keeps numbers as the text of their fields. */
export type BookingSettingsFormValues = {
  timezone: string;
  horizonDays: string;
  minNoticeMinutes: string;
  cancellationDeadlineHours: string;
  onlineBookingEnabled: boolean;
};

export const SETTINGS_FIELDS = [
  "timezone",
  "horizonDays",
  "minNoticeMinutes",
  "cancellationDeadlineHours",
  "onlineBookingEnabled",
] as const;

export const toSettingsFormValues = (
  settings: IBookingSettings,
): BookingSettingsFormValues => ({
  timezone: settings.timezone,
  horizonDays: String(settings.horizonDays),
  minNoticeMinutes: String(settings.minNoticeMinutes),
  cancellationDeadlineHours: String(settings.cancellationDeadlineHours),
  onlineBookingEnabled: settings.onlineBookingEnabled,
});

/** The PUT body: every writable field, numbers as numbers. */
export const toSettingsBody = (
  values: BookingSettingsFormValues,
): IBookingSettingsBody => ({
  timezone: values.timezone,
  horizonDays: Number(values.horizonDays),
  minNoticeMinutes: Number(values.minNoticeMinutes),
  cancellationDeadlineHours: Number(values.cancellationDeadlineHours),
  onlineBookingEnabled: values.onlineBookingEnabled,
});
