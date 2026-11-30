import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { handleDuplicateFieldsError } from "@nizar-repo/custom-router/errors";
import { pick } from "@nizar-repo/custom-router/pick";
import { MedicalHistoriesSDK } from "@nizar-repo/medical-histories-sdk";
import { IPatient, PatientMatch } from "@nizar-repo/patients-types";
import { createServiceToken } from "@nizar-repo/route-protection";
import ApiSDK from "@nizar-repo/server-sdk";
import { PaginationQuery } from "@nizar-repo/shared-types/PaginationTypes";
import createHttpError from "http-errors";
import Patients from "models/patients";

import { ACTIVE_PATIENT } from "helpers/findPaginated";
import logger from "helpers/logger";
import {
  compareMatches,
  dayRange,
  isCandidate,
  matchedFieldsOf,
  MatchInput,
  MAX_MATCH_SCAN,
  MAX_MATCHES,
  normalisePhone,
  StoredPatient,
  storedPhonePattern,
} from "helpers/patientMatching";

const DUPLICATE_KEY = 11000;

/** The fields a request may write on a patient (never `archived`). */
export const WRITABLE_PATIENT_FIELDS = [
  "fullName",
  "birthDate",
  "phoneNumber",
  "email",
] as const;

/**
 * A unique index error names the patient's fields, never `practiceId` (it is
 * the caller's own practice, and not a field the request wrote).
 */
const duplicateError = (error: unknown) =>
  handleDuplicateFieldsError(error, { hiddenFields: ["practiceId"] });

/**
 * The medical-histories SDK with a service token minted for this call: valid
 * for 60 seconds, allowed only to create medical histories, and carrying the
 * caller's practice so the history is created in the same practice.
 */
const medicalHistoriesSDK = (practiceId: string) =>
  new MedicalHistoriesSDK(
    new ApiSDK().setBearerToken(
      createServiceToken(
        "patients",
        [
          {
            accessPrivilege: ACCESS_PRIVILEGE.WRITE,
            resource: RESOURCE.MEDICAL_HISTORIES,
          },
        ],
        { practiceId }
      )
    )
  );

/** Creates an empty medical history of the practice in the medical-histories service. */
const createMedicalHistory = async (practiceId: string): Promise<string> => {
  try {
    const id = await medicalHistoriesSDK(practiceId).addMedicalHistoryData({
      body: {},
    });
    return id.toString();
  } catch (error) {
    logger.error(error);
    throw createHttpError(502, "Could not create the medical history");
  }
};

/*
 * Every function takes the caller's practice (from the verified token) and
 * reads or writes only that practice's patients. A patient of another
 * practice is answered exactly like a missing one: 404 "Patient not found".
 */

export const getPatientData = async (
  practiceId: string,
  query: PaginationQuery,
  filter: { medicalHistoryIds?: string[] } = {}
) => Patients.findPaginated(practiceId, query, filter);

/**
 * At most MAX_MATCHES of the practice's patients that plausibly are the
 * person described (rules in helpers/patientMatching.ts), best first. Only
 * the practice's patients that share the birth date or the phone are read
 * (at most MAX_MATCH_SCAN), then compared field by field.
 */
export const getPatientMatches = async (
  practiceId: string,
  input: MatchInput
): Promise<PatientMatch[]> => {
  const or: Record<string, unknown>[] = [];
  if (input.birthDate) {
    const { start, end } = dayRange(input.birthDate);
    or.push({ birthDate: { $gte: start, $lt: end } });
  }
  const phone = input.phoneNumber ? normalisePhone(input.phoneNumber) : "";
  if (phone) or.push({ phoneNumber: { $regex: storedPhonePattern(phone) } });
  if (or.length === 0) return [];

  // Archived patients are never suggested.
  const stored = await Patients.find(
    { practiceId, ...ACTIVE_PATIENT, $or: or },
    {
      fullName: 1,
      birthDate: 1,
      phoneNumber: 1,
      email: 1,
      medicalHistoryId: 1,
    }
  )
    .sort({ _id: 1 })
    .limit(MAX_MATCH_SCAN)
    .lean<StoredPatient[]>();

  return stored
    .map((patient) => ({ patient, fields: matchedFieldsOf(input, patient) }))
    .filter(({ fields }) => isCandidate(fields))
    .sort(compareMatches)
    .slice(0, MAX_MATCHES)
    .map(({ patient, fields }) => ({
      _id: patient._id.toString(),
      fullName: patient.fullName,
      birthDate: new Date(patient.birthDate).toISOString(),
      phoneNumber: patient.phoneNumber,
      ...(patient.email && { email: patient.email }),
      ...(patient.medicalHistoryId && { medicalHistoryId: patient.medicalHistoryId }),
      matchedFields: fields,
    }));
};

/** A patient of the practice, archived or not (with its `archived` flag). */
export const getPatientDataById = async (practiceId: string, id: string) => {
  const patientData = await Patients.findOne({ _id: id, practiceId }).lean();
  if (!patientData) {
    throw createHttpError(404, "Patient not found");
  }
  return { ...patientData, archived: patientData.archived === true };
};

/**
 * Creates the patient's medical history first (in the medical-histories API,
 * same practice), then the patient. As before, a patient that cannot be
 * saved (for example a duplicate) leaves that new history behind, empty.
 */
export const addPatientData = async (practiceId: string, data: IPatient) => {
  const medicalHistoryId = await createMedicalHistory(practiceId);
  try {
    await Patients.create({
      ...pick(data, WRITABLE_PATIENT_FIELDS),
      medicalHistoryId,
      practiceId,
      archived: false,
    });
  } catch (error) {
    throw duplicateError(error);
  }
};

export const updatePatientData = async (
  practiceId: string,
  id: string,
  data: Partial<IPatient>
) => {
  let patientData;
  try {
    patientData = await Patients.findOneAndUpdate(
      { _id: id, practiceId },
      { $set: pick(data, WRITABLE_PATIENT_FIELDS) },
      { returnDocument: "after", runValidators: true }
    );
  } catch (error) {
    throw duplicateError(error);
  }
  if (!patientData) {
    throw createHttpError(404, "Patient not found");
  }
};

/** 409 of a restore whose identity is taken by an active patient. */
export const RESTORE_IDENTITY_TAKEN_MESSAGE =
  "An active patient with the same name, birth date and phone number already exists. Change one of the two records, then restore this patient.";

/**
 * Archives the patient (DELETE /patients/:id). Idempotent: a patient already
 * archived keeps its first `archivedAt`. Its medical history, appointments
 * and account link (all in the medical-histories API) are untouched.
 */
export const archivePatient = async (
  practiceId: string,
  id: string,
  now: Date = new Date()
) => {
  const archived = await Patients.updateOne(
    { _id: id, practiceId, archived: { $ne: true } },
    { $set: { archived: true, archivedAt: now } }
  );
  if (archived.matchedCount === 1) return;
  if (!(await Patients.exists({ _id: id, practiceId })))
    throw createHttpError(404, "Patient not found");
};

/**
 * Restores an archived patient (POST /patients/:id/restore). Idempotent: an
 * active patient answers the same. 409 when an active patient of the
 * practice already has the same identity (checked first, and enforced by
 * the unique partial index).
 */
export const restorePatient = async (practiceId: string, id: string) => {
  const patient = await Patients.findOne(
    { _id: id, practiceId },
    { fullName: 1, birthDate: 1, phoneNumber: 1, archived: 1 }
  ).lean();
  if (!patient) throw createHttpError(404, "Patient not found");
  if (patient.archived !== true) return;

  const taken = () => createHttpError(409, RESTORE_IDENTITY_TAKEN_MESSAGE);
  if (
    await Patients.exists({
      practiceId,
      fullName: patient.fullName,
      birthDate: patient.birthDate,
      phoneNumber: patient.phoneNumber,
      _id: { $ne: patient._id },
      ...ACTIVE_PATIENT,
    })
  )
    throw taken();
  try {
    await Patients.updateOne(
      { _id: id, practiceId, archived: true },
      { $set: { archived: false }, $unset: { archivedAt: "" } }
    );
  } catch (error) {
    if ((error as { code?: unknown })?.code === DUPLICATE_KEY) throw taken();
    throw error;
  }
};

/** Inserts the patients, each with a new medical history, like a single create. */
export const addPatientDataBulk = async (
  practiceId: string,
  data: IPatient[]
) => {
  const patients = [];
  for (const patient of data) {
    patients.push({
      ...pick(patient, WRITABLE_PATIENT_FIELDS),
      medicalHistoryId: await createMedicalHistory(practiceId),
      practiceId,
      archived: false,
    });
  }
  try {
    await Patients.insertMany(patients);
  } catch (error) {
    throw duplicateError(error);
  }
};
