import { PAYMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import { body, param } from "express-validator";

import { isDate, isNonNegativeNumber } from "helpers/validation";

const paymentStatuses = Object.values(PAYMENT_STATUS);

/**
 * The rules of an appointment body. Each `acts[n].id` must be one id string
 * (the dashboard used to send an array, which passed isMongoId element by
 * element and then failed in Mongoose with a 500).
 */
const appointmentFields = ({ optional }: { optional: boolean }) => {
  const chains = [
    body("date", "Invalid Date").custom(isDate),
    body("paymentStatus", "Invalid Payment Status")
      .isString()
      .bail()
      .isIn(paymentStatuses),
    body("acts", "Invalid Acts").isArray({ min: 1 }),
    body("confirmedPrice", "Invalid Confirmed Price")
      .custom(isNonNegativeNumber)
      .toFloat(),
  ];
  return [
    ...(optional ? chains.map((chain) => chain.optional()) : chains),
    body("notes", "Invalid Notes").optional().isString(),
    body("acts.*", "Invalid Act").isObject(),
    body("acts.*.id", "Invalid Act ID").isString().bail().isMongoId(),
    body("acts.*.teeth", "Invalid Act Teeth").optional().isString(),
  ];
};

export const addAppointmentDataValidator = [
  param("medicalHistoryId", "Invalid Medical History ID").isMongoId(),
  ...appointmentFields({ optional: false }),
];

export const getAppointmentDataByIdValidator = [
  param("id", "Invalid Object ID").isMongoId(),
];

export const updateAppointmentDataValidator = [
  param("id", "Invalid Object ID").isMongoId(),
  ...appointmentFields({ optional: true }),
];

export const deleteAppointmentDataValidator = [
  param("id", "Invalid Object ID").isMongoId(),
];
