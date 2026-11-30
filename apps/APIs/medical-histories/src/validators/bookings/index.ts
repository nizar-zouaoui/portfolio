import { ONLINE_BOOKING_LIMITS } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import {
  isBirthDate,
  normaliseFullName,
  normalisePhoneNumber,
  PROFILE_LIMITS,
} from "@nizar-repo/shared-types/profile";
import { body, param, query } from "express-validator";

/** Whether a text holds a control character other than tab and line breaks. */
const hasControlCharacter = (text: string) =>
  [...text].some((char) => {
    const code = char.charCodeAt(0);
    // 9 tab, 10 line feed, 13 carriage return are allowed; 127 is DEL.
    return (code < 32 && code !== 9 && code !== 10 && code !== 13) || code === 127;
  });

/** An ISO 8601 date-time with a zone ("2026-12-01T09:00:00.000Z", "...+01:00"). */
const ISO_DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;

export const isIsoDateTime = (value: unknown) =>
  typeof value === "string" &&
  ISO_DATE_TIME.test(value) &&
  !Number.isNaN(new Date(value).getTime());

export const FULL_NAME_MESSAGE = `Full name must be ${PROFILE_LIMITS.FULL_NAME_MIN} to ${PROFILE_LIMITS.FULL_NAME_MAX} letters, spaces, hyphens, apostrophes or dots`;
export const BIRTH_DATE_MESSAGE = `Birth date must be a real date (YYYY-MM-DD) from ${PROFILE_LIMITS.BIRTH_DATE_MIN}, before today`;
export const PHONE_MESSAGE =
  "Invalid Phone Number: digits, spaces and + ( ) - . (3 to 30 characters)";
export const NOTE_MESSAGE = `The note is plain text of at most ${ONLINE_BOOKING_LIMITS.PATIENT_NOTE_MAX} characters`;

/**
 * POST /bookings. `doctorId` and `actId` must be texts here; whether they
 * name a bookable doctor and act is the service's 404 (the public routes'
 * rule). The patient details follow the profile rules
 * (@nizar-repo/shared-types/profile) and are normalised.
 */
export const createBookingValidator = [
  body("doctorId", "Invalid doctor").isString(),
  body("actId", "Invalid reason").isString(),
  body("startsAt", "startsAt must be an ISO date-time with a zone").custom(isIsoDateTime),
  body("patient", "Invalid patient details").isObject(),
  body("patient.fullName", FULL_NAME_MESSAGE)
    .custom((value: unknown) => normaliseFullName(value) !== null)
    .customSanitizer(normaliseFullName),
  body("patient.birthDate", BIRTH_DATE_MESSAGE).custom((value: unknown) => isBirthDate(value)),
  body("patient.phoneNumber", PHONE_MESSAGE)
    .custom((value: unknown) => normalisePhoneNumber(value) !== null)
    .customSanitizer(normalisePhoneNumber),
  body("patientNote", NOTE_MESSAGE)
    .optional({ values: "null" })
    .isString()
    .bail()
    .trim()
    .isLength({ max: ONLINE_BOOKING_LIMITS.PATIENT_NOTE_MAX })
    .bail()
    .custom((value: string) => !hasControlCharacter(value)),
];

const isWhole = (min: number, max: number) => (value: unknown) =>
  typeof value === "string" && /^\d{1,5}$/.test(value) && Number(value) >= min && Number(value) <= max;

const pageAndLimit = [
  query("page", "page must be a whole number from 1 to 10000").optional().custom(isWhole(1, 10000)),
  query("limit", `limit must be a whole number from 1 to ${ONLINE_BOOKING_LIMITS.LIST_MAX_LIMIT}`)
    .optional()
    .custom(isWhole(1, ONLINE_BOOKING_LIMITS.LIST_MAX_LIMIT)),
];

/** GET /bookings/mine. */
export const getMyBookingsValidator = [...pageAndLimit];

/** POST /bookings/:id/cancel. */
export const cancelMyBookingValidator = [param("id", "Invalid Object ID").isMongoId()];

/** POST /bookings/:id/unlink. */
export const unlinkMineValidator = [param("id", "Invalid Object ID").isMongoId()];

/**
 * POST /appointments/:id/link: the booking id in the path and the medical
 * history id in the body, both 24-hex ids (a text; an object such as
 * `{ "$ne": null }` is refused).
 */
export const linkBookingValidator = [
  param("id", "Invalid Object ID").isMongoId(),
  body("medicalHistoryId", "medicalHistoryId must be a medical history id")
    .isString()
    .bail()
    .isMongoId(),
];

/** DELETE /medical-histories/:id/link. */
export const unlinkMedicalHistoryValidator = [param("id", "Invalid Object ID").isMongoId()];

/** GET /appointments/online. */
export const getOnlineAppointmentsValidator = [
  ...pageAndLimit,
  query("status", `status must be one of ${Object.values(APPOINTMENT_STATUS).join(", ")}`)
    .optional()
    .custom(
      (value: unknown) =>
        typeof value === "string" &&
        (Object.values(APPOINTMENT_STATUS) as string[]).includes(value)
    ),
];

/** The page and limit of a validated list query (defaults 1 and 10). */
export const pageOf = (raw: { page?: unknown; limit?: unknown }) => ({
  page: typeof raw.page === "string" ? Number(raw.page) : 1,
  limit:
    typeof raw.limit === "string" ? Number(raw.limit) : ONLINE_BOOKING_LIMITS.LIST_DEFAULT_LIMIT,
});
