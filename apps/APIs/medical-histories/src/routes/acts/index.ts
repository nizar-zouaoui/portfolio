import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute, requirePractice } from "@nizar-repo/route-protection";
import * as actsController from "controllers/acts";
import { router } from "init";
import * as actsValidator from "validators/acts";

const BASE_ROUTE = "/acts";

// Every route: a valid token (401), the privilege (403), then a practice in
// the token (403 "No practice"); handlers only ever see that practice's data.

router.get(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.ACTS),
  requirePractice(),
  actsValidator.getActDataValidator,
  actsController.getActsPaginated
);
router.get(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.ACTS),
  requirePractice(),
  ...actsValidator.getActDataByIdValidator,
  validateRequest,
  actsController.getActById
);
router.post(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.ACTS),
  requirePractice(),
  ...actsValidator.addActDataValidator,
  validateRequest,
  actsController.addAct
);

router.patch(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.ACTS),
  requirePractice(),
  ...actsValidator.updateActDataValidator,
  validateRequest,
  actsController.updateAct
);
// Archives the act: no route deletes an act (build step 6b).
router.delete(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.DELETE, RESOURCE.ACTS),
  requirePractice(),
  ...actsValidator.deleteActDataValidator,
  validateRequest,
  actsController.deleteActData
);
router.post(
  `${BASE_ROUTE}/:id/restore`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.ACTS),
  requirePractice(),
  ...actsValidator.restoreActDataValidator,
  validateRequest,
  actsController.restoreAct
);
export default router;
