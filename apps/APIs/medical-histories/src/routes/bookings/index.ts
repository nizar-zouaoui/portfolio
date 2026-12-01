/**
 * The patient's side of online booking: any signed-in account (a doctor
 * acting as a patient too), never `requirePractice`. The patient is always
 * the token's account; service tokens are refused.
 */
import { validateRequest } from "@nizar-repo/custom-router";
import {
  authenticate,
  requireConfirmedEmail,
  SERVICE_ROLE_NAME,
} from "@nizar-repo/route-protection";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import * as bookingsController from "controllers/bookings";
import { NextFunction, Request, Response } from "express";
import createHttpError from "http-errors";
import { router } from "init";
import * as bookingsValidator from "validators/bookings";

const BASE_ROUTE = "/bookings";

/** A service token is not an account: it cannot book or hold bookings. */
const refuseServiceTokens = (_req: Request, res: Response, next: NextFunction) => {
  const token = res.locals.token as TokenPayloadType | undefined;
  if (token?.role?.name === SERVICE_ROLE_NAME)
    return next(createHttpError(403, "Only an account may book"));
  return next();
};

// Booking needs a confirmed email address (D38): the token's
// emailConfirmed claim, else 403 EMAIL_NOT_CONFIRMED_MESSAGE. The other
// routes (my appointments, cancelling, unlinking) do not.
router.post(
  BASE_ROUTE,
  authenticate(),
  refuseServiceTokens,
  requireConfirmedEmail(),
  ...bookingsValidator.createBookingValidator,
  validateRequest,
  bookingsController.createBooking
);
router.get(
  `${BASE_ROUTE}/mine`,
  authenticate(),
  refuseServiceTokens,
  ...bookingsValidator.getMyBookingsValidator,
  validateRequest,
  bookingsController.getMyBookings
);
router.post(
  `${BASE_ROUTE}/:id/cancel`,
  authenticate(),
  refuseServiceTokens,
  ...bookingsValidator.cancelMyBookingValidator,
  validateRequest,
  bookingsController.cancelMyBooking
);
// The account removes its link to the practice of an appointment it sees.
router.post(
  `${BASE_ROUTE}/:id/unlink`,
  authenticate(),
  refuseServiceTokens,
  ...bookingsValidator.unlinkMineValidator,
  validateRequest,
  bookingsController.unlinkMine
);

export default router;
