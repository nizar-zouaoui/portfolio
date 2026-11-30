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

export const HISTORY_HAS_APPOINTMENTS_MESSAGE =
  "This medical history has appointments, so it cannot be removed. Archive the patient instead.";
export const HISTORY_IS_LINKED_MESSAGE =
  "This medical history is linked to an online account, so it cannot be removed. Archive the patient instead.";

/**
 * Removes an EMPTY, UNLINKED medical history only (build step 6b): the
 * clean-up of a history left behind by a patient creation that failed. A
 * history with any appointment (of any source) or with an account link is
 * a 409 and stays; nothing else is ever removed. The link condition is part
 * of the delete itself; the appointment check runs just before it (no
 * transactions on a standalone MongoDB, see the README).
 */
export const deleteMedicalHistoryData = async (
  practiceId: string,
  id: string
) => {
  const history = await MedicalHistories.findOne(
    { _id: id, practiceId },
    { linkedUserId: 1 }
  ).lean();
  if (!history) throw createHttpError(404, "MedicalHistory not found");
  if (history.linkedUserId) throw createHttpError(409, HISTORY_IS_LINKED_MESSAGE);
  if (await Appointments.exists({ practiceId, medicalHistoryId: id }))
    throw createHttpError(409, HISTORY_HAS_APPOINTMENTS_MESSAGE);

  const deleted = await MedicalHistories.deleteOne({
    _id: id,
    practiceId,
    linkedUserId: { $exists: false },
  });
  if (deleted.deletedCount === 1) return;
  // Linked (or removed) meanwhile.
  if (await MedicalHistories.exists({ _id: id, practiceId }))
    throw createHttpError(409, HISTORY_IS_LINKED_MESSAGE);
  throw createHttpError(404, "MedicalHistory not found");
};
