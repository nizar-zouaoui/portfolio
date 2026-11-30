import { param } from "express-validator";

import { paginationValidator } from "helpers/validation";

/** Fields the appointments of a medical history can be sorted on. */
export const APPOINTMENT_SORT_FIELDS = [
  "startsAt",
  "endsAt",
  "status",
  "confirmedPrice",
  "paymentStatus",
  "createdAt",
  "updatedAt",
] as const;

/**
 * A medical history has no field of its own: the body is ignored (an older
 * caller's `appointmentIds` list included).
 */
export const addMedicalHistoryDataValidator = [];

export const getMedicalHistoryDataByIdValidator = [
  param("id", "Invalid Object ID").isMongoId(),
];

export const getMedicalHistoryPaginationValidator = paginationValidator(
  APPOINTMENT_SORT_FIELDS
);

export const deleteMedicalHistoryDataValidator = [
  param("id", "Invalid Object ID").isMongoId(),
];
