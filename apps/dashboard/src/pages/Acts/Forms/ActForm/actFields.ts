import { ACT_DURATION_LIMITS } from "@nizar-repo/medical-histories-types";

/** The act fields the API may name in a 422. */
export const ACT_FIELDS = [
  "name",
  "price",
  "description",
  "durationMinutes",
  "bookableOnline",
] as const;
export type ActField = (typeof ACT_FIELDS)[number];

/** A whole number of minutes within ACT_DURATION_LIMITS (the field gives text). */
export const isDuration = (value: unknown) => {
  const text = String(value ?? "").trim();
  return (
    /^\d+$/.test(text) &&
    Number(text) >= ACT_DURATION_LIMITS.MIN &&
    Number(text) <= ACT_DURATION_LIMITS.MAX
  );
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
    (error as { response?: { data?: { fields?: { path?: string; msg?: string }[] } } } | null)
      ?.response?.data?.fields ?? [];
  if (!Array.isArray(fields)) return [];
  return fields.flatMap(({ path, msg }) =>
    (ACT_FIELDS as readonly string[]).includes(String(path))
      ? [{ name: path as ActField, message: String(msg ?? "Invalid value") }]
      : []
  );
};
