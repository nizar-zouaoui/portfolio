import { BookingRouteTypes } from "@nizar-repo/medical-histories-types";
import { callerPracticeId } from "@nizar-repo/route-protection";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { Request, Response } from "express";
import * as bookingServices from "services/bookings";
import { pageOf } from "validators/bookings";

type Locals = { token: TokenPayloadType };
type Routes = BookingRouteTypes;

/**
 * The account is always the verified token's: its id and email. Nothing in
 * the body or path names the patient.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const caller = (res: Response<any, Locals>) => ({
  userId: res.locals.token.userId,
  email: res.locals.token.email,
});

export const createBooking = async (
  req: Request<unknown, unknown, Routes["/bookings"]["POST"]["body"]>,
  res: Response<Routes["/bookings"]["POST"]["response"], Locals>
) => {
  res.status(201).send(await bookingServices.createBooking(caller(res), req.body));
};

export const getMyBookings = async (
  req: Request<unknown, unknown, unknown, { page?: string; limit?: string }>,
  res: Response<Routes["/bookings/mine"]["GET"]["response"], Locals>
) => {
  res.status(200).send(await bookingServices.getMyBookings(caller(res).userId, pageOf(req.query)));
};

export const cancelMyBooking = async (
  req: Request<Routes["/bookings/:id/cancel"]["POST"]["params"]>,
  res: Response<Routes["/bookings/:id/cancel"]["POST"]["response"], Locals>
) => {
  res.status(200).send(await bookingServices.cancelMyBooking(caller(res).userId, req.params.id));
};

export const getOnlineAppointments = async (
  req: Request<unknown, unknown, unknown, { page?: string; limit?: string; status?: string }>,
  res: Response<Routes["/appointments/online"]["GET"]["response"], Locals>
) => {
  res.status(200).send(
    await bookingServices.getPracticeOnlineAppointments(callerPracticeId(res), {
      ...pageOf(req.query),
      status: typeof req.query.status === "string" ? req.query.status : undefined,
    })
  );
};
