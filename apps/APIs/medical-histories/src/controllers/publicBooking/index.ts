import { AvailabilityRouteTypes } from "@nizar-repo/medical-histories-types";
import { Request, Response } from "express";
import * as publicBooking from "services/publicBooking";

type Routes = AvailabilityRouteTypes;

export const getBookingInfo = async (
  req: Request<Routes["/public/doctors/:doctorId/booking-info"]["GET"]["params"]>,
  res: Response<Routes["/public/doctors/:doctorId/booking-info"]["GET"]["response"]>
) => {
  res.status(200).send(await publicBooking.getPublicBookingInfo(req.params.doctorId));
};

export const getSlots = async (
  req: Request<
    Routes["/public/doctors/:doctorId/slots"]["GET"]["params"],
    unknown,
    unknown,
    publicBooking.PublicSlotsQuery
  >,
  res: Response<Routes["/public/doctors/:doctorId/slots"]["GET"]["response"]>
) => {
  res.status(200).send(await publicBooking.getPublicSlots(req.params.doctorId, req.query));
};
