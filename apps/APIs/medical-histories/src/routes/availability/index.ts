import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import {
  protectRoute,
  requirePractice,
  requireService,
} from "@nizar-repo/route-protection";
import * as availabilityController from "controllers/availability";
import { router } from "init";
import * as availabilityValidator from "validators/availability";

// Every route: a valid token (401), the privilege on AVAILABILITY (403), then
// a practice in the token (403 "No practice"). The practice comes from the
// token only, and "the doctor" is always the caller (the token's userId).

router.get(
  "/booking-settings",
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.AVAILABILITY),
  requirePractice(),
  availabilityController.getBookingSettings
);
router.put(
  "/booking-settings",
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.AVAILABILITY),
  requirePractice(),
  ...availabilityValidator.putBookingSettingsValidator,
  validateRequest,
  availabilityController.putBookingSettings
);

// The practices API only: its service token (subject service:practices),
// minted with WRITE_ALL on BOOKING_SUSPENSIONS (which no role has) and the
// practice being suspended or reactivated as its practiceId.
router.post(
  "/booking-settings/suspension",
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.BOOKING_SUSPENSIONS),
  requireService("practices"),
  requirePractice(),
  ...availabilityValidator.postSuspensionValidator,
  validateRequest,
  availabilityController.postSuspension
);

router.get(
  "/availability/mine",
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.AVAILABILITY),
  requirePractice(),
  availabilityController.getMyAvailability
);
router.put(
  "/availability/mine",
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.AVAILABILITY),
  requirePractice(),
  ...availabilityValidator.putAvailabilityValidator,
  validateRequest,
  availabilityController.putMyAvailability
);
router.get(
  "/availability/mine/exceptions",
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.AVAILABILITY),
  requirePractice(),
  availabilityController.getMyExceptions
);
router.post(
  "/availability/mine/exceptions",
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.AVAILABILITY),
  requirePractice(),
  ...availabilityValidator.postExceptionValidator,
  validateRequest,
  availabilityController.postMyException
);
router.delete(
  "/availability/mine/exceptions/:id",
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.AVAILABILITY),
  requirePractice(),
  ...availabilityValidator.deleteExceptionValidator,
  validateRequest,
  availabilityController.deleteMyException
);

export default router;
