import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute } from "@nizar-repo/route-protection";
import * as appointmentsController from "controllers/appointments";
import { router } from "init";
import * as appointmentsValidator from "validators/appointments";

const BASE_ROUTE = "/appointments";

router.get(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.APPOINTMENTS),
  ...appointmentsValidator.getAppointmentDataByIdValidator,
  validateRequest,
  appointmentsController.getAppointmentDataById
);
router.post(
  `${BASE_ROUTE}/:medicalHistoryId`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.APPOINTMENTS),
  ...appointmentsValidator.addAppointmentDataValidator,
  validateRequest,
  appointmentsController.addAppointmentData
);

router.patch(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.APPOINTMENTS),
  ...appointmentsValidator.updateAppointmentDataValidator,
  validateRequest,
  appointmentsController.updateAppointmentData
);
router.delete(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.DELETE, RESOURCE.APPOINTMENTS),
  ...appointmentsValidator.deleteAppointmentDataValidator,
  validateRequest,
  appointmentsController.deleteAppointmentData
);
export default router;
