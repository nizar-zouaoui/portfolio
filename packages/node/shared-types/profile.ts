/**
 * The patient profile fields (full name, birth date, phone number): one set
 * of rules for the account's own profile (auth API, PATCH /users/me) and for
 * the patient details of an online booking (medical-histories API, POST
 * /bookings). Server code only (it uses `Temporal`); the Next client restates
 * the limits for its forms and the APIs' tests pin them.
 */

export const PROFILE_LIMITS = {
  /** A full name is 2 to 100 characters once trimmed. */
  FULL_NAME_MIN: 2,
  FULL_NAME_MAX: 100,
  /** The earliest birth date accepted. */
  BIRTH_DATE_MIN: "1900-01-01",
} as const;

/**
 * Digits, spaces and + ( ) - . with 3 to 30 characters: the same loose format
 * the practices API accepts for a practice's phone number.
 */
export const PROFILE_PHONE_PATTERN = /^[0-9+().\-\s]{3,30}$/;

/** Letters (any script, with their marks), spaces, apostrophes, hyphens and dots, starting with a letter. */
const FULL_NAME_PATTERN = /^\p{L}[\p{L}\p{M}' .’-]*$/u;

/**
 * The full name to store: trimmed, inner runs of spaces made one, or null
 * when the value is not an acceptable name.
 */
export const normaliseFullName = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  if (
    name.length < PROFILE_LIMITS.FULL_NAME_MIN ||
    name.length > PROFILE_LIMITS.FULL_NAME_MAX ||
    !FULL_NAME_PATTERN.test(name)
  )
    return null;
  return name;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Whether `value` is a real calendar date "YYYY-MM-DD" from 1900-01-01 up to
 * the day before `today` (a "YYYY-MM-DD", by default today in UTC).
 */
export const isBirthDate = (
  value: unknown,
  today: string = Temporal.Now.plainDateISO("UTC").toString()
): value is string => {
  if (typeof value !== "string" || !DATE.test(value)) return false;
  let date: Temporal.PlainDate;
  try {
    date = Temporal.PlainDate.from(value, { overflow: "reject" });
  } catch {
    return false;
  }
  return (
    Temporal.PlainDate.compare(date, Temporal.PlainDate.from(PROFILE_LIMITS.BIRTH_DATE_MIN)) >= 0 &&
    Temporal.PlainDate.compare(date, Temporal.PlainDate.from(today)) < 0
  );
};

/** The phone number to store (trimmed), or null when it is not one. */
export const normalisePhoneNumber = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const phone = value.trim();
  return PROFILE_PHONE_PATTERN.test(phone) ? phone : null;
};
