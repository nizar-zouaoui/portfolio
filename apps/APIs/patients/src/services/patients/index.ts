import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { handleDuplicateFieldsError } from "@nizar-repo/custom-router/errors";
import { pick } from "@nizar-repo/custom-router/pick";
import { MedicalHistoriesSDK } from "@nizar-repo/medical-histories-sdk";
import { IPatient } from "@nizar-repo/patients-types";
import { createServiceToken } from "@nizar-repo/route-protection";
import ApiSDK from "@nizar-repo/server-sdk";
import { PaginationQuery } from "@nizar-repo/shared-types/PaginationTypes";
import createHttpError from "http-errors";
import Patients from "models/patients";

import logger from "helpers/logger";

/** The fields a request may write on a patient. */
export const WRITABLE_PATIENT_FIELDS = [
  "fullName",
  "birthDate",
  "phoneNumber",
  "email",
] as const;

/**
 * The medical-histories SDK with a service token minted for this call: valid
 * for 60 seconds and allowed only to create medical histories.
 */
const medicalHistoriesSDK = () =>
  new MedicalHistoriesSDK(
    new ApiSDK().setBearerToken(
      createServiceToken("patients", [
        {
          accessPrivilege: ACCESS_PRIVILEGE.WRITE,
          resource: RESOURCE.MEDICAL_HISTORIES,
        },
      ])
    )
  );

/** Creates an empty medical history in the medical-histories service. */
const createMedicalHistory = async (): Promise<string> => {
  try {
    const id = await medicalHistoriesSDK().addMedicalHistoryData({
      body: { appointmentIds: [] },
    });
    return id.toString();
  } catch (error) {
    logger.error(error);
    throw createHttpError(502, "Could not create the medical history");
  }
};

export const getPatientData = async (query: PaginationQuery) =>
  Patients.findPaginated(query);

export const getPatientDataById = async (id: string) => {
  const patientData = await Patients.findById(id).lean();
  if (!patientData) {
    throw createHttpError(404, "Patient not found");
  }
  return patientData;
};

export const addPatientData = async (data: IPatient) => {
  const medicalHistoryId = await createMedicalHistory();
  try {
    await Patients.create({
      ...pick(data, WRITABLE_PATIENT_FIELDS),
      medicalHistoryId,
    });
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }
};

export const updatePatientData = async (
  id: string,
  data: Partial<IPatient>
) => {
  let patientData;
  try {
    patientData = await Patients.findOneAndUpdate(
      { _id: id },
      { $set: pick(data, WRITABLE_PATIENT_FIELDS) },
      { returnDocument: "after", runValidators: true }
    );
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }
  if (!patientData) {
    throw createHttpError(404, "Patient not found");
  }
};

export const deletePatientData = async (id: string) => {
  const patientData = await Patients.findOneAndDelete({
    _id: id,
  });
  if (!patientData) {
    throw createHttpError(404, "Patient not found");
  }
};

/** Inserts the patients, each with a new medical history, like a single create. */
export const addPatientDataBulk = async (data: IPatient[]) => {
  const patients = [];
  for (const patient of data) {
    patients.push({
      ...pick(patient, WRITABLE_PATIENT_FIELDS),
      medicalHistoryId: await createMedicalHistory(),
    });
  }
  try {
    await Patients.insertMany(patients);
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }
};
