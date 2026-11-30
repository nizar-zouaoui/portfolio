import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute, requirePractice } from "@nizar-repo/route-protection";
import * as appointmentsController from "controllers/appointments";
import { router } from "init";
import * as appointmentsValidator from "validators/appointments";

const BASE_ROUTE = "/appointments";

// Every route: a valid token (401), the privilege (403), then a practice in
// the token (403 "No practice"); handlers only ever see that practice's data.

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
