import { body, param } from "express-validator";

import { paginationValidator } from "helpers/validation";

/** Fields the appointments of a medical history can be sorted on. */
export const APPOINTMENT_SORT_FIELDS = [
  "date",
  "confirmedPrice",
  "paymentStatus",
  "createdAt",
  "updatedAt",
] as const;

export const addMedicalHistoryDataValidator = [
  body("appointmentIds", "Invalid Appointment IDs").isArray(),
  body("appointmentIds.*", "Invalid Appointment ID")
    .isString()
    .bail()
    .isMongoId(),
];

export const getMedicalHistoryDataByIdValidator = [
  param("id", "Invalid Object ID").isMongoId(),
];

export const getMedicalHistoryPaginationValidator = paginationValidator(
  APPOINTMENT_SORT_FIELDS
);

export const deleteMedicalHistoryDataValidator = [
  param("id", "Invalid Object ID").isMongoId(),
];
