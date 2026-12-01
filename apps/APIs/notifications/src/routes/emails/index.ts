import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { EMAIL_CALLER_SERVICES } from "@nizar-repo/notifications-sdk/contract";
import { protectRoute, requireService } from "@nizar-repo/route-protection";
import * as emailsController from "controllers/emails";
import { router } from "init";
import * as emailsValidator from "validators/emails";

// Service route: the auth, medical-histories and practices APIs queue an
// email. Only their short-lived service tokens pass: WRITE_ALL on EMAILS
// (no role has it), and requireService refuses any other token, GOD and
// every other service included. The Nginx gateway has no route to this API.
router.post(
  "/emails",
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.EMAILS),
  requireService(...EMAIL_CALLER_SERVICES),
  ...emailsValidator.queueEmailValidator,
  validateRequest,
  emailsController.queueEmail
);

export default router;
