import { validateRequest } from "@nizar-repo/custom-router";
import { authenticate } from "@nizar-repo/route-protection";
import * as authController from "controllers/auth";
import { router } from "init";
import * as authValidator from "validators/auth";

const BASE_ROUTE = "/auth";

router.post(
  `${BASE_ROUTE}/classic/login`,
  ...authValidator.classicSignInValidator,
  validateRequest,
  authController.classicSignIn
);
router.post(
  `${BASE_ROUTE}/classic/sign-up`,
  ...authValidator.classicSignUpValidator,
  validateRequest,
  authController.classicSignUp
);

// The refresh token in the body is the credential: no access token needed
// (it may have expired). GET /auth/refresh-access-token is gone: an access
// token alone can no longer be renewed.
router.post(`${BASE_ROUTE}/refresh`, authController.refresh);
router.post(`${BASE_ROUTE}/logout`, authController.logout);

// Self-service: any valid access token, whatever the role.
router.post(`${BASE_ROUTE}/logout-all`, authenticate(), authController.logoutAll);
export default router;
