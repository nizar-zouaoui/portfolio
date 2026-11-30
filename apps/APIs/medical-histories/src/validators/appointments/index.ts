import {
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { body, param } from "express-validator";

import { isDate, isNonNegativeNumber } from "helpers/validation";

const paymentStatuses = Object.values(PAYMENT_STATUS);
const appointmentStatuses = Object.values(APPOINTMENT_STATUS);

export const ENDS_AT_AFTER_STARTS_AT = "End must be after the start";

/**
 * `endsAt` is strictly after `startsAt` when both are in the body. (When an
 * update sends only `endsAt`, the service compares it with the stored start.)
 */
const isAfterStartsAt = (value: unknown, { req }: { req: unknown }) => {
  const { startsAt } = (req as { body: { startsAt?: unknown } }).body;
  if (!isDate(startsAt) || !isDate(value)) return true;
  return (
    new Date(value as string).getTime() >
    new Date(startsAt as string).getTime()
  );
};

/**
 * The rules of an appointment body. Each `acts[n].id` must be one id string
 * (the dashboard used to send an array, which passed isMongoId element by
 * element and then failed in Mongoose with a 500). `source` and
 * `medicalHistoryId` are never read from the body; `date` was replaced by
 * `startsAt` and `endsAt` and is refused.
 */
const appointmentFields = ({ optional }: { optional: boolean }) => {
  const chains = [
    body("startsAt", "Invalid Start Date").custom(isDate),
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
    body("endsAt", "Invalid End Date")
      .optional()
      .custom(isDate)
      .bail()
      .custom(isAfterStartsAt)
      .withMessage(ENDS_AT_AFTER_STARTS_AT),
    body("status", "Invalid Status")
      .optional()
      .isString()
      .bail()
      .isIn(appointmentStatuses),
    body("date", "date was replaced by startsAt and endsAt")
      .not()
      .exists(),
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
