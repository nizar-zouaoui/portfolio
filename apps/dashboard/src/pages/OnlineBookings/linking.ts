/**
 * Linking an online booking's account to a patient record (build step 6a).
 *
 * The patients API and the medical-histories API are two services; the
 * dashboard coordinates the steps that touch both, and every step is safe to
 * repeat:
 *
 * "Create a new patient from this booking" is
 *   1. create the patient from the booking's details (patients API; it also
 *      creates the patient's medical history);
 *   2. find that patient again among the practice's possible matches for the
 *      same details: the one whose name, birth date and phone are exactly
 *      what step 1 sent (the patients API's identity, unique per practice);
 *   3. link the booking's account to its medical history (medical-histories
 *      API, itself safe to repeat).
 * When step 1 answers that this identity already exists (a duplicate, for
 * example because an earlier attempt stopped after step 1), it goes on with
 * step 2 and finds the patient created then: repeating never creates a second
 * patient with the same identity. When step 2 or 3 fails, the booking is
 * still not linked and the doctor can simply try again.
 */
import { PatientSnapshot } from "@nizar-repo/medical-histories-types";
import { PatientMatch, PatientMatchField } from "@nizar-repo/patients-types";

import { formatBirthDate } from "./bookingFormat";

/** How each matched field is named to the doctor. */
export const MATCH_FIELD_LABELS: Record<PatientMatchField, string> = {
  fullName: "Name",
  birthDate: "Birth date",
  phoneNumber: "Phone",
  email: "Email",
};

/** "17 Apr 1990" from a stored birth date (an ISO date-time at midnight UTC). */
export const formatRecordBirthDate = (birthDate: string | Date) => {
  const iso =
    typeof birthDate === "string" ? birthDate : birthDate.toISOString();
  return formatBirthDate(iso.slice(0, 10));
};

/**
 * The booking's name, birth date and phone are what the person typed: the
 * suggestions rest on them, so the doctor is told plainly.
 */
export const UNVERIFIED_DETAILS_NOTE =
  "The name, birth date and phone were entered by the person who booked and are not verified. Link only when you are sure it is the same person, for example after seeing them at the practice.";

/** The question asked before any link: it names both sides and the account's email. */
export const linkConfirmation = (
  booking: Pick<PatientSnapshot, "fullName" | "birthDate" | "email">,
  record: { fullName: string; birthDate: string | Date },
) =>
  `Link the account ${booking.email}, which booked as ${booking.fullName}, born ${formatBirthDate(
    booking.birthDate,
  )}, to the patient record ${record.fullName}, born ${formatRecordBirthDate(
    record.birthDate,
  )}? The account will see this record's appointments.\n\n${UNVERIFIED_DETAILS_NOTE}`;

/**
 * The patients API takes Tunisian numbers without the country code (it
 * checks "+216-<number>"): a leading "+216", "00216" or "(+216)" is dropped.
 */
export const patientPhoneFrom = (phone: string) =>
  phone
    .trim()
    .replace(/^\(?\s*(?:\+|00)\s*216\s*\)?[\s.-]*/, "")
    .trim();

/** The new patient made from a booking's details. */
export const patientFromSnapshot = (snapshot: PatientSnapshot) => ({
  fullName: snapshot.fullName.trim(),
  birthDate: snapshot.birthDate,
  phoneNumber: patientPhoneFrom(snapshot.phoneNumber),
  email: snapshot.email,
});

export type NewPatient = ReturnType<typeof patientFromSnapshot>;

/** The candidate that is exactly the patient `created` describes, if any. */
export const findCreatedPatient = (
  matches: PatientMatch[],
  created: NewPatient,
) =>
  matches.find(
    (match) =>
      match.fullName === created.fullName &&
      match.birthDate.slice(0, 10) === created.birthDate &&
      match.phoneNumber === created.phoneNumber,
  );

type ErrorBody = {
  message?: unknown;
  fields?: { path?: unknown; msg?: unknown }[];
};

/** The status and body of a failed API call (an axios error), if it is one. */
const apiResponseOf = (error: unknown) => {
  const response = (
    error as { response?: { status?: unknown; data?: unknown } } | null
  )?.response;
  return response && typeof response.status === "number"
    ? { status: response.status, data: (response.data ?? {}) as ErrorBody }
    : null;
};

/** Whether the patients API refused a patient because this identity exists. */
export const isDuplicatePatient = (error: unknown) => {
  const response = apiResponseOf(error);
  return response?.status === 400 && response.data.message === "Duplicate keys";
};

/**
 * What a failed step says: the API's message and its field errors, or the
 * dashboard's own message for a step that failed here.
 */
export const failureMessage = (error: unknown) => {
  const response = apiResponseOf(error);
  if (response) {
    const message =
      typeof response.data.message === "string"
        ? response.data.message
        : "Something went wrong";
    const fields = (
      Array.isArray(response.data.fields) ? response.data.fields : []
    )
      .map(
        (field) => `${String(field?.path ?? "")}: ${String(field?.msg ?? "")}`,
      )
      .join("; ");
    return fields ? `${message} (${fields})` : message;
  }
  return error instanceof Error && error.message
    ? error.message
    : "Something went wrong";
};

export const CREATED_PATIENT_NOT_FOUND =
  "The new patient record could not be found. Please try again.";
export const RECORD_WITHOUT_HISTORY =
  "This patient record has no appointments file to link to.";

type Steps = {
  addPatient: (patient: NewPatient) => Promise<unknown>;
  findMatches: (snapshot: PatientSnapshot) => Promise<PatientMatch[]>;
  link: (medicalHistoryId: string) => Promise<unknown>;
};

/**
 * Creates the patient from the booking (or finds the one an earlier attempt
 * created), then links the booking's account to its medical history.
 */
export const createPatientAndLink = async (
  snapshot: PatientSnapshot,
  steps: Steps,
) => {
  const patient = patientFromSnapshot(snapshot);
  try {
    await steps.addPatient(patient);
  } catch (error) {
    if (!isDuplicatePatient(error)) throw error;
  }
  const created = findCreatedPatient(
    await steps.findMatches(snapshot),
    patient,
  );
  if (!created) throw new Error(CREATED_PATIENT_NOT_FOUND);
  if (!created.medicalHistoryId) throw new Error(RECORD_WITHOUT_HISTORY);
  await steps.link(created.medicalHistoryId);
  return created;
};
