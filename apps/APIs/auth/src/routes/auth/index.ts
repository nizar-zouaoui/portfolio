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

// Email confirmation. Using a link needs no session (it may be opened in
// another browser): the token in the body is the credential, rate limited
// per address. Browsers reach it only through the Next server's
// /api/email/confirm, which checks the Origin like login; the gateway
// answers 404 for this path, like the token routes above.
router.post(`${BASE_ROUTE}/email/confirm`, authController.confirmEmail);
// Sending a link again: the signed-in account's own, rate limited per
// account and per address.
router.post(
  `${BASE_ROUTE}/email/resend`,
  authenticate(),
  ...authValidator.resendEmailLinkValidator,
  validateRequest,
  authController.resendEmailLink
);

// Password reset (email step 3). Neither needs a session. Asking for a
// link answers the same 202 whether an account uses the email or not, rate
// limited per network address (429) and per email (silently). Using a link
// checks the new password's rules first, then the token (the credential),
// rate limited per network address. Browsers reach both only through the
// Next server's /api/password/forgot and /api/password/reset, which check
// the Origin like login; the gateway answers 404 for these paths.
router.post(
  `${BASE_ROUTE}/password/forgot`,
  ...authValidator.forgotPasswordValidator,
  validateRequest,
  authController.forgotPassword
);
router.post(
  `${BASE_ROUTE}/password/reset`,
  ...authValidator.resetPasswordValidator,
  validateRequest,
  authController.resetPassword
);
export default router;
