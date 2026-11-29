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

// Self-service: any valid token, whatever the role.
router.get(
  `${BASE_ROUTE}/refresh-access-token`,
  authenticate(),
  authController.refreshAccessToken
);
export default router;
