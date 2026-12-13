import { formatBirthDate } from "@nizar-repo/ui";

/** A Tunisian number of 8 digits in groups, as the boards write it: "25 678 901". Anything else as stored. */
export const formatPhone = (phone: string | undefined | null) => {
  const digits = (phone ?? "").replace(/\s+/g, "");
  return /^\d{8}$/.test(digits)
    ? `${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5)}`
    : (phone ?? "");
};

const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000;

/** A patient's age in whole years, from the stored birth date. */
export const ageOf = (birthDate: string, now = Date.now()) =>
  Math.floor((now - new Date(birthDate).getTime()) / YEAR_MS);

/** "Age: 35 years". */
export const ageLine = (birthDate: string) => `Age: ${ageOf(birthDate)} years`;

/** The phone card's line: "Born 9 Jan 1991 · Age: 35 years". */
export const bornLine = (birthDate: string) =>
  `Born ${formatBirthDate(birthDate)} · ${ageLine(birthDate)}`;

/** The path of a patient's appointments (medical history). */
export const appointmentsPath = (patientId: string) => `/patients/${patientId}/medical-histories`;
