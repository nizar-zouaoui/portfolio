import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute, requirePractice } from "@nizar-repo/route-protection";
import * as appointmentsController from "controllers/appointments";
import * as bookingsController from "controllers/bookings";
import * as calendarController from "controllers/calendar";
import { router } from "init";
import * as appointmentsValidator from "validators/appointments";
import * as bookingsValidator from "validators/bookings";
import * as calendarValidator from "validators/calendar";

import { refuseServiceTokens } from "helpers/refuseServiceTokens";

const BASE_ROUTE = "/appointments";

// Every route: a valid token (401), the privilege (403), then a practice in
// the token (403 "No practice"); handlers only ever see that practice's data.

// The practice's online bookings (patient details from the booking's
// snapshot). Declared before /:id, which would take "online" for an id.
router.get(
  `${BASE_ROUTE}/online`,
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.APPOINTMENTS),
  requirePractice(),
  ...bookingsValidator.getOnlineAppointmentsValidator,
  validateRequest,
  bookingsController.getOnlineAppointments
);
// The practice's calendar: every appointment of the caller's practice that
// overlaps [from, to) (at most six weeks), with only what the dashboard's
// Calendar page shows. Declared before /:id, which would take "calendar".
router.get(
  `${BASE_ROUTE}/calendar`,
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.APPOINTMENTS),
  requirePractice(),
  ...calendarValidator.getCalendarValidator,
  validateRequest,
  calendarController.getCalendar
);
// A member of the practice links the account of an online booking to one of
// the practice's medical histories: it writes the history (the link) and
// appointments (attached to it), so both privileges are needed. Only an
// account (the member who links), never a service token.
router.post(
  `${BASE_ROUTE}/:id/link`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.MEDICAL_HISTORIES),
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.APPOINTMENTS),
  requirePractice(),
  refuseServiceTokens,
  ...bookingsValidator.linkBookingValidator,
  validateRequest,
  bookingsController.linkBooking
);
router.get(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.APPOINTMENTS),
  requirePractice(),
  ...appointmentsValidator.getAppointmentDataByIdValidator,
  validateRequest,
  appointmentsController.getAppointmentDataById
);
router.post(
  `${BASE_ROUTE}/:medicalHistoryId`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.APPOINTMENTS),
  requirePractice(),
  ...appointmentsValidator.addAppointmentDataValidator,
  validateRequest,
  appointmentsController.addAppointmentData
);

router.patch(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.APPOINTMENTS),
  requirePractice(),
  ...appointmentsValidator.updateAppointmentDataValidator,
  validateRequest,
  appointmentsController.updateAppointmentData
);
router.delete(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.DELETE, RESOURCE.APPOINTMENTS),
  requirePractice(),
  ...appointmentsValidator.deleteAppointmentDataValidator,
  validateRequest,
  appointmentsController.deleteAppointmentData
);
export default router;
