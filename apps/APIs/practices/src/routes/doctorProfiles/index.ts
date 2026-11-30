import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute, requirePractice } from "@nizar-repo/route-protection";
import * as profilesController from "controllers/doctorProfiles";
import { router } from "init";
import * as profilesValidator from "validators/doctorProfiles";

const BASE_ROUTE = "/doctor-profiles";

// The doctor's own public profile: READ / WRITE on PRACTICES, as the
// Practice page, and a practice in the token. The account and the practice
// come from the token only; these routes never take an id.
router.get(
  `${BASE_ROUTE}/mine`,
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.PRACTICES),
  requirePractice(),
  profilesController.getMyProfile
);
router.put(
  `${BASE_ROUTE}/mine`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.PRACTICES),
  requirePractice(),
  ...profilesValidator.saveMyProfileValidator,
  validateRequest,
  profilesController.saveMyProfile
);

export default router;
