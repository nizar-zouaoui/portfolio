import {
  ACT_DURATION_LIMITS,
  TIME_STEP_MINUTES,
} from "@nizar-repo/medical-histories-types";

/** The act fields the API may name in a 422. */
export const ACT_FIELDS = [
  "name",
  "price",
  "description",
  "durationMinutes",
  "bookableOnline",
] as const;
export type ActField = (typeof ACT_FIELDS)[number];

/**
 * A whole number of minutes within ACT_DURATION_LIMITS, in steps of
 * TIME_STEP_MINUTES (the field gives text).
 */
export const isDuration = (value: unknown) => {
  const text = String(value ?? "").trim();
  return (
    /^\d+$/.test(text) &&
    Number(text) >= ACT_DURATION_LIMITS.MIN &&
    Number(text) <= ACT_DURATION_LIMITS.MAX &&
    Number(text) % TIME_STEP_MINUTES === 0
  );
};

export const DURATION_REQUIRED_MESSAGE = "Duration is required";
export const DURATION_INVALID_MESSAGE = `Duration must be a whole number of minutes from ${ACT_DURATION_LIMITS.MIN} to ${ACT_DURATION_LIMITS.MAX}, in steps of ${TIME_STEP_MINUTES}`;
/** What the duration does, in one sentence, with its limits. */
export const DURATION_HELP = `How long an appointment for this act lasts, and the step between the times patients are offered (${ACT_DURATION_LIMITS.MIN} to ${ACT_DURATION_LIMITS.MAX} minutes, in steps of ${TIME_STEP_MINUTES}).`;

/** "45 min", "1 h", "1 h 30 min" for a duration in minutes. */
export const formatDuration = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
};

/** The body sent: the duration as a number when it is there. */
export const toActBody = <T extends object>(values: T): T =>
  !("durationMinutes" in values) ||
  values.durationMinutes === undefined ||
  values.durationMinutes === ""
    ? values
    : { ...values, durationMinutes: Number(values.durationMinutes) };

/** The API's field errors of an act request, for the form's fields. */
export const actFieldErrors = (error: unknown) => {
  const fields =
    (
      error as {
        response?: { data?: { fields?: { path?: string; msg?: string }[] } };
      } | null
    )?.response?.data?.fields ?? [];
  if (!Array.isArray(fields)) return [];
  return fields.flatMap(({ path, msg }) =>
    (ACT_FIELDS as readonly string[]).includes(String(path))
      ? [{ name: path as ActField, message: String(msg ?? "Invalid value") }]
      : [],
  );
};
