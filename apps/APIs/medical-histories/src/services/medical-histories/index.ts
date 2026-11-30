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
 * are matched on the practice too. `link` tells whether the history is
 * linked to an online account: since when, that account's email (as its
 * booking gave it) and who linked it; never the account's id.
 */
export const getMedicalHistoryDataById = async (
  practiceId: string,
  id: string,
  query: ValidPaginationQuery
): Promise<MedicalHistoryPage> => {
  const history = await MedicalHistories.findOne(
    { _id: id, practiceId },
    { linkedUserId: 1, linkedAt: 1, linkedAccountEmail: 1, linkedByEmail: 1 }
  ).lean();
  if (!history) throw createHttpError(404, "MedicalHistory not found");

  const [page] = await Appointments.aggregate<Omit<MedicalHistoryPage, "link">>(
    getAppointmentsPaginationPipeline(practiceId, id, query)
  );
  const link =
    history.linkedUserId && history.linkedAt
      ? {
          linkedAt: new Date(history.linkedAt).toISOString(),
          accountEmail: history.linkedAccountEmail ?? null,
          linkedByEmail: history.linkedByEmail ?? null,
        }
      : null;
  return { ...(page ?? emptyPage(query.page)), link };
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
