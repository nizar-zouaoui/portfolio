import { MedicalHistoryRouteTypes } from "@nizar-repo/medical-histories-types";
import { emptyPage } from "@nizar-repo/shared-types/pagination";
import { ValidPaginationQuery } from "@nizar-repo/shared-types/validation";
import createHttpError from "http-errors";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";

import getAppointmentsPaginationPipeline from "helpers/findPaginatedAppointments";

/*
 * Every function takes the caller's practice (from the verified token) and
 * reads or writes only that practice's medical histories. A history of
 * another practice is answered exactly like a missing one: 404
 * "MedicalHistory not found".
 */

type MedicalHistoryPage =
  MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["response"];

/**
 * One page of the appointments of a medical history of the practice (404 if
 * it does not exist in the practice). The appointments and their joined acts
 * are matched on the practice too.
 */
export const getMedicalHistoryDataById = async (
  practiceId: string,
  id: string,
  query: ValidPaginationQuery
): Promise<MedicalHistoryPage> => {
  if (!(await MedicalHistories.exists({ _id: id, practiceId })))
    throw createHttpError(404, "MedicalHistory not found");

  const [page] = await Appointments.aggregate<MedicalHistoryPage>(
    getAppointmentsPaginationPipeline(practiceId, id, query)
  );
  return page ?? emptyPage(query.page);
};

/** Creates an empty medical history of the practice and answers its id. */
export const addMedicalHistoryData = async (practiceId: string) => {
  const medicalHistory = await MedicalHistories.create({ practiceId });
  return medicalHistory._id.toString();
};

/**
 * Deletes the medical history only. Its appointments are kept, still
 * pointing to the deleted id, as they were kept (and no longer listed
 * anywhere) when the history held a list of their ids.
 */
export const deleteMedicalHistoryData = async (
  practiceId: string,
  id: string
) => {
  const medicalHistoryData = await MedicalHistories.findOneAndDelete({
    _id: id,
    practiceId,
  });
  if (!medicalHistoryData) {
    throw createHttpError(404, "MedicalHistory not found");
  }
};
