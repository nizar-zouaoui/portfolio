import { MedicalHistoryRouteTypes } from "@nizar-repo/medical-histories-types";
import { emptyPage } from "@nizar-repo/shared-types/pagination";
import { ValidPaginationQuery } from "@nizar-repo/shared-types/validation";
import createHttpError from "http-errors";
import Appointments from "models/appointments";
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

  const [page] = await Appointments.aggregate<MedicalHistoryPage>(
    getAppointmentsPaginationPipeline(id, query)
  );
  return page ?? emptyPage(query.page);
};

/** Creates an empty medical history and answers its id. */
export const addMedicalHistoryData = async () => {
  const medicalHistory = await MedicalHistories.create({});
  return medicalHistory._id.toString();
};

/**
 * Deletes the medical history only. Its appointments are kept, still
 * pointing to the deleted id, as they were kept (and no longer listed
 * anywhere) when the history held a list of their ids.
 */
export const deleteMedicalHistoryData = async (id: string) => {
  const medicalHistoryData = await MedicalHistories.findOneAndDelete({
    _id: id,
  });
  if (!medicalHistoryData) {
    throw createHttpError(404, "MedicalHistory not found");
  }
};
