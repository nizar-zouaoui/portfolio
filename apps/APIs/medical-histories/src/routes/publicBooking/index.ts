/**
 * PUBLIC ROUTES: no token. Never add protectRoute, authenticate or
 * requirePractice here, and never answer anything but the allow-listed
 * shapes of services/publicBooking (free times and bookable acts only).
 * The gateway rate-limits /api/v1/medical-histories/public (nginx/README.md).
 */
import { validateRequest } from "@nizar-repo/custom-router";
import * as publicBookingController from "controllers/publicBooking";
import { router } from "init";
import * as availabilityValidator from "validators/availability";

router.get(
  "/public/doctors/:doctorId/booking-info",
  publicBookingController.getBookingInfo
);
router.get(
  "/public/doctors/:doctorId/slots",
  ...availabilityValidator.publicSlotsValidator,
  validateRequest,
  publicBookingController.getSlots
);

export default router;
