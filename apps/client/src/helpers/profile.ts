/**
 * The account's patient profile as the client sees it. The auth API owns it
 * (validators with @nizar-repo/shared-types/profile); this app depends on
 * neither, so the shape and the limits are restated here for the form, and
 * the API's own answer (422 naming the field) stays the authority.
 */

export type Profile = {
  email: string;
  username: string;
  /** Whether `email` is confirmed. */
  emailConfirmed: boolean;
  /** A new address waiting for its confirmation link, if any. */
  pendingEmail?: string;
  fullName?: string;
  /** "YYYY-MM-DD". */
  birthDate?: string;
  phoneNumber?: string;
};

/** The form's values: every field is text, "" for none. */
export type ProfileInput = { fullName: string; birthDate: string; phoneNumber: string };

export const PROFILE_FIELDS = ["fullName", "birthDate", "phoneNumber"] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];

export const PROFILE_LABELS: Record<ProfileField, string> = {
  fullName: "Full name",
  birthDate: "Birth date",
  phoneNumber: "Phone number",
};

export const FULL_NAME_MIN = 2;
export const FULL_NAME_MAX = 100;
export const BIRTH_DATE_MIN = "1900-01-01";
/** The practices' loose phone format, as the APIs check it. */
export const PHONE_NUMBER_PATTERN = /^[0-9+().\-\s]{3,30}$/;
const FULL_NAME_PATTERN = /^\p{L}[\p{L}\p{M}' .’-]*$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const text = (value: unknown) => (typeof value === "string" && value !== "" ? value : undefined);

/** Only the profile's fields, as text; anything else the server sent is dropped. */
export const toProfile = (raw: unknown): Profile => {
  const source = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const profile: Profile = {
    email: text(source.email) ?? "",
    username: text(source.username) ?? "",
    // The auth API answers when the address was confirmed (GET /users/me);
    // /api/profile answers the boolean. Either one means confirmed.
    emailConfirmed: source.emailConfirmed === true || text(source.emailConfirmedAt) !== undefined,
  };
  const pendingEmail = text(source.pendingEmail);
  if (pendingEmail !== undefined) profile.pendingEmail = pendingEmail;
  for (const field of PROFILE_FIELDS) {
    const value = text(source[field]);
    if (value !== undefined) profile[field] = value;
  }
  return profile;
};

/** Whether the profile holds what a booking needs: name, birth date and phone. */
export const isProfileComplete = (profile: Partial<Profile> | null | undefined) =>
  !!profile && PROFILE_FIELDS.every((field) => !!profile[field]);

/** Today's date "YYYY-MM-DD" in UTC, as the APIs compare birth dates. */
export const todayUtc = (now: Date = new Date()) => now.toISOString().slice(0, 10);

/** A real calendar date "YYYY-MM-DD". */
export const isRealDate = (value: string) => {
  if (!DATE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
};

/**
 * The form's own check of one field (the API checks again): a message, or
 * null when the value is fine. An empty value is fine here (it clears the
 * field); `required` makes it an error.
 */
export const profileFieldError = (
  field: ProfileField,
  raw: string,
  { required = false, now = new Date() }: { required?: boolean; now?: Date } = {}
): string | null => {
  const value = raw.trim();
  if (!value) return required ? `${PROFILE_LABELS[field]} is required` : null;
  switch (field) {
    case "fullName": {
      const name = value.replace(/\s+/g, " ");
      if (name.length < FULL_NAME_MIN || name.length > FULL_NAME_MAX)
        return `Full name must be ${FULL_NAME_MIN} to ${FULL_NAME_MAX} characters`;
      return FULL_NAME_PATTERN.test(name)
        ? null
        : "Full name can only contain letters, spaces, hyphens, apostrophes and dots";
    }
    case "birthDate":
      if (!isRealDate(value)) return "Birth date must be a real date";
      if (value < BIRTH_DATE_MIN) return "Birth date must be in 1900 or later";
      return value < todayUtc(now) ? null : "Birth date must be in the past";
    case "phoneNumber":
      return PHONE_NUMBER_PATTERN.test(value)
        ? null
        : "Phone number may hold digits, spaces and + ( ) - . (3 to 30 characters)";
  }
};

/** The body of PATCH /api/profile: trimmed values, "" to clear a field. */
export const toProfileBody = (input: ProfileInput) => ({
  fullName: input.fullName.trim().replace(/\s+/g, " "),
  birthDate: input.birthDate.trim(),
  phoneNumber: input.phoneNumber.trim(),
});

export const toProfileInput = (profile: Partial<Profile> | null): ProfileInput => ({
  fullName: profile?.fullName ?? "",
  birthDate: profile?.birthDate ?? "",
  phoneNumber: profile?.phoneNumber ?? "",
});
