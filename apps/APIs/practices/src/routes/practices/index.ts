import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute, requireService } from "@nizar-repo/route-protection";
import * as practicesController from "controllers/practices";
import { router } from "init";
import * as practicesValidator from "validators/practices";

const BASE_ROUTE = "/practices";

// The caller's own practice: READ / WRITE on PRACTICES, and the practice id
// is taken from the token only. Declared before /:id.
router.get(
  `${BASE_ROUTE}/mine`,
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.PRACTICES),
  practicesController.getMyPractice
);
router.patch(
  `${BASE_ROUTE}/mine`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.PRACTICES),
  ...practicesValidator.updateMyPracticeValidator,
  validateRequest,
  practicesController.updateMyPractice
);

// Administrators: *_ALL privileges on PRACTICES (GOD among the default roles).
router.get(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.PRACTICES),
  practicesValidator.getPracticesValidator,
  practicesController.getPractices
);
router.get(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.PRACTICES),
  ...practicesValidator.getPracticeByIdValidator,
  validateRequest,
  practicesController.getPracticeById
);
router.patch(
  `${BASE_ROUTE}/:id/status`,
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.PRACTICES),
  ...practicesValidator.updatePracticeStatusValidator,
  validateRequest,
  practicesController.updatePracticeStatus
);

// Service route: the medical-histories API reads the names a booking email
// shows (the practice's name, and the display name of the appointment's
// doctor in that practice). No role holds PRACTICE_EMAIL_DETAILS, and
// requireService refuses any token that is not that service's, GOD included.
router.get(
  `${BASE_ROUTE}/:id/email-details`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.PRACTICE_EMAIL_DETAILS),
  requireService("medical-histories"),
  ...practicesValidator.getEmailDetailsValidator,
  validateRequest,
  practicesController.getEmailDetails
);

export default router;
