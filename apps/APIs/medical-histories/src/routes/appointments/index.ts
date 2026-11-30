import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute, requirePractice } from "@nizar-repo/route-protection";
import * as appointmentsController from "controllers/appointments";
import * as bookingsController from "controllers/bookings";
import { router } from "init";
import * as appointmentsValidator from "validators/appointments";
import * as bookingsValidator from "validators/bookings";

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
