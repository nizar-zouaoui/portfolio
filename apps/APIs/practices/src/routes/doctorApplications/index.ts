import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import {
  authenticate,
  protectRoute,
  requireConfirmedEmail,
} from "@nizar-repo/route-protection";
import * as applicationsController from "controllers/doctorApplications";
import { router } from "init";
import * as applicationsValidator from "validators/doctorApplications";

const BASE_ROUTE = "/applications";

// The applicant: any signed-in account (a USER has no privilege at all).
// The account comes from the token only; these routes never take an id.
// No requirePractice: an applicant has no practice yet.
// Applying needs a confirmed email address (A32): the token's
// emailConfirmed claim, else 403 EMAIL_NOT_CONFIRMED_MESSAGE. Reading one's
// own applications does not.
router.post(
  `${BASE_ROUTE}/`,
  authenticate(),
  requireConfirmedEmail(),
  ...applicationsValidator.createApplicationValidator,
  validateRequest,
  applicationsController.createApplication
);
// Declared before /:id.
router.get(
  `${BASE_ROUTE}/mine`,
  authenticate(),
  applicationsController.getMyApplications
);

// Administrators: READ_ALL / WRITE_ALL on DOCTOR_APPLICATIONS (GOD among the
// default roles).
router.get(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.DOCTOR_APPLICATIONS),
  applicationsValidator.getApplicationsValidator,
  applicationsController.getApplications
);
router.get(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.DOCTOR_APPLICATIONS),
  ...applicationsValidator.getApplicationByIdValidator,
  validateRequest,
  applicationsController.getApplicationById
);
router.post(
  `${BASE_ROUTE}/:id/approve`,
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.DOCTOR_APPLICATIONS),
  ...applicationsValidator.approveApplicationValidator,
  validateRequest,
  applicationsController.approveApplication
);
router.post(
  `${BASE_ROUTE}/:id/reject`,
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.DOCTOR_APPLICATIONS),
  ...applicationsValidator.rejectApplicationValidator,
  validateRequest,
  applicationsController.rejectApplication
);

export default router;
