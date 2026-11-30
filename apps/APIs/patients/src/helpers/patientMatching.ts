/**
 * Possible matches between the details someone gave (for example in an
 * online booking) and the practice's own patient records. Suggestions only:
 * nothing here links or changes anything.
 *
 * Normalisation:
 * - name: Unicode compatibility decomposition (NFKD), every combining mark
 *   removed (so "é" is "e", "Ï" is "I", Arabic vowel marks go), lower case,
 *   every run of spaces, hyphens, apostrophes (' and ’), backticks and dots
 *   is one space, trimmed. Two names match when they hold the same words in
 *   any order ("Ben-Salah Amira" matches "amira ben salah").
 * - phone: digits only; a leading "00" is dropped, then a leading Tunisian
 *   country code "216" when 8 digits remain ("+216 20 123 456", "0021620123456"
 *   and "20 123 456" are all "20123456"). Numbers of fewer than 6 digits are
 *   never compared.
 * - birth date: the calendar date ("YYYY-MM-DD"); stored birth dates are the
 *   midnight UTC of that date (the dashboard sends "YYYY-MM-DD").
 * - email: trimmed, lower case.
 *
 * A patient is a candidate when it shares the birth date AND (the name or
 * the phone), or shares the phone AND the name. Email never qualifies a
 * candidate on its own; it only adds to `matchedFields` and to the order.
 */
import { PatientMatchField } from "@nizar-repo/patients-types";

export const MAX_MATCHES = 5;
/** At most this many stored patients are compared for one query. */
export const MAX_MATCH_SCAN = 500;
export const MIN_PHONE_DIGITS = 6;

export const normaliseName = (value: string) =>
  value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[\s'’`.-]+/gu, " ")
    .trim();

/** The words of a normalised name, sorted, joined by one space. */
export const nameKey = (value: string) =>
  normaliseName(value).split(" ").filter(Boolean).sort().join(" ");

export const normalisePhone = (value: string) => {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("216") && digits.length === 11) digits = digits.slice(3);
  return digits.length >= MIN_PHONE_DIGITS ? digits : "";
};

export const normaliseEmail = (value: string) => value.trim().toLowerCase();

/**
 * A pattern that matches a stored phone number whose normalised digits are
 * `digits`: any non-digits between the digits, and an optional "00", "216"
 * or "00216" in front. Built from digits only, so nothing of the input is
 * ever interpreted as a regular expression.
 */
export const storedPhonePattern = (digits: string) =>
  `^\\D*(?:(?:00)?\\D*216\\D*)?${digits.split("").join("\\D*")}\\D*$`;

/** The midnight UTC of a "YYYY-MM-DD" date and of the next day. */
export const dayRange = (date: string) => {
  const start = new Date(`${date}T00:00:00.000Z`);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
};

export type MatchInput = {
  fullName?: string;
  birthDate?: string;
  phoneNumber?: string;
  email?: string;
};

export type StoredPatient = {
  _id: { toString(): string };
  fullName: string;
  birthDate: Date;
  phoneNumber: string;
  email?: string | null;
  medicalHistoryId?: string | null;
  createdAt?: Date;
};

/** The fields of `patient` that match `input`, in a fixed order. */
export const matchedFieldsOf = (input: MatchInput, patient: StoredPatient) => {
  const fields: PatientMatchField[] = [];
  const name = input.fullName ? nameKey(input.fullName) : "";
  if (name && name === nameKey(patient.fullName)) fields.push("fullName");
  if (
    input.birthDate &&
    patient.birthDate instanceof Date &&
    !Number.isNaN(patient.birthDate.getTime()) &&
    patient.birthDate.toISOString().slice(0, 10) === input.birthDate
  )
    fields.push("birthDate");
  const phone = input.phoneNumber ? normalisePhone(input.phoneNumber) : "";
  if (phone && phone === normalisePhone(patient.phoneNumber)) fields.push("phoneNumber");
  const email = input.email ? normaliseEmail(input.email) : "";
  if (email && patient.email && email === normaliseEmail(patient.email)) fields.push("email");
  return fields;
};

/** The rule above: birth date and (name or phone), or phone and name. */
export const isCandidate = (fields: PatientMatchField[]) => {
  const has = (field: PatientMatchField) => fields.includes(field);
  return (
    (has("birthDate") && (has("fullName") || has("phoneNumber"))) ||
    (has("phoneNumber") && has("fullName"))
  );
};

const WEIGHT: Record<PatientMatchField, number> = {
  fullName: 8,
  birthDate: 4,
  phoneNumber: 2,
  email: 1,
};

/**
 * Best first: more matched fields first; among equals, the name counts more
 * than the birth date, which counts more than the phone, then the email;
 * then the name (alphabetically) and the id, so the order never varies.
 */
export const compareMatches = (
  a: { fields: PatientMatchField[]; patient: StoredPatient },
  b: { fields: PatientMatchField[]; patient: StoredPatient }
) => {
  const weight = (fields: PatientMatchField[]) =>
    fields.reduce((sum, field) => sum + WEIGHT[field], 0);
  return (
    b.fields.length - a.fields.length ||
    weight(b.fields) - weight(a.fields) ||
    a.patient.fullName.localeCompare(b.patient.fullName) ||
    a.patient._id.toString().localeCompare(b.patient._id.toString())
  );
};
