import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute } from "@nizar-repo/route-protection";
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

export default router;
