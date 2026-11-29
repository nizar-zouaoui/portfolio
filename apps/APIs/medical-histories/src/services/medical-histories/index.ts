import { handleDuplicateFieldsError } from "@nizar-repo/custom-router/errors";
import {
  IMedicalHistory,
  MedicalHistoryRouteTypes,
} from "@nizar-repo/medical-histories-types";
import { emptyPage } from "@nizar-repo/shared-types/pagination";
import { ValidPaginationQuery } from "@nizar-repo/shared-types/validation";
import createHttpError from "http-errors";
import MedicalHistories from "models/medical-histories";

import getAppointmentsPaginationPipeline from "helpers/findPaginatedAppointments";

type MedicalHistoryPage =
  MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["response"];

/** One page of the appointments of a medical history (404 if it does not exist). */
export const getMedicalHistoryDataById = async (
  id: string,
  query: ValidPaginationQuery
): Promise<MedicalHistoryPage> => {
  if (!(await MedicalHistories.exists({ _id: id })))
    throw createHttpError(404, "MedicalHistory not found");

  const [page] = await MedicalHistories.aggregate<MedicalHistoryPage>(
    getAppointmentsPaginationPipeline(id, query)
  );
  return page ?? emptyPage(query.page);
};

export const addMedicalHistoryData = async (data: IMedicalHistory) => {
  try {
    const medicalHistory = await MedicalHistories.create({
      appointmentIds: data.appointmentIds,
    });
    return medicalHistory._id.toString();
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }
};

export const deleteMedicalHistoryData = async (id: string) => {
  const medicalHistoryData = await MedicalHistories.findOneAndDelete({
    _id: id,
  });
  if (!medicalHistoryData) {
    throw createHttpError(404, "MedicalHistory not found");
  }
};
