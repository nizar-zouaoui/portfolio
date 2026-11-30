import { AvailabilityRouteTypes } from "@nizar-repo/medical-histories-types";
import { callerPracticeId } from "@nizar-repo/route-protection";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { Request, Response } from "express";
import * as availabilityServices from "services/availability";

type Locals = { token: TokenPayloadType };
type Routes = AvailabilityRouteTypes;

/** The doctor is always the caller: the account id of the verified token. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const callerDoctorId = (res: Response<any, Locals>) => res.locals.token.userId;

export const getBookingSettings = async (
  _: Request,
  res: Response<Routes["/booking-settings"]["GET"]["response"], Locals>
) => {
  res
    .status(200)
    .send(await availabilityServices.getBookingSettings(callerPracticeId(res)));
};

export const putBookingSettings = async (
  req: Request<unknown, unknown, Routes["/booking-settings"]["PUT"]["body"]>,
  res: Response<Routes["/booking-settings"]["PUT"]["response"], Locals>
) => {
  res
    .status(200)
    .send(await availabilityServices.saveBookingSettings(callerPracticeId(res), req.body));
};

export const postSuspension = async (
  req: Request<unknown, unknown, Routes["/booking-settings/suspension"]["POST"]["body"]>,
  res: Response<Routes["/booking-settings/suspension"]["POST"]["response"], Locals>
) => {
  res
    .status(200)
    .send(
      await availabilityServices.setPracticeSuspension(
        callerPracticeId(res),
        req.body.suspended,
        new Date(req.body.changedAt)
      )
    );
};

export const getMyAvailability = async (
  _: Request,
  res: Response<Routes["/availability/mine"]["GET"]["response"], Locals>
) => {
  res
    .status(200)
    .send(await availabilityServices.getMyRules(callerPracticeId(res), callerDoctorId(res)));
};

export const putMyAvailability = async (
  req: Request<unknown, unknown, Routes["/availability/mine"]["PUT"]["body"]>,
  res: Response<Routes["/availability/mine"]["PUT"]["response"], Locals>
) => {
  res
    .status(200)
    .send(
      await availabilityServices.saveMyRules(
        callerPracticeId(res),
        callerDoctorId(res),
        req.body.rules
      )
    );
};

export const getMyExceptions = async (
  _: Request,
  res: Response<Routes["/availability/mine/exceptions"]["GET"]["response"], Locals>
) => {
  res
    .status(200)
    .send(
      await availabilityServices.getMyExceptions(callerPracticeId(res), callerDoctorId(res))
    );
};

export const postMyException = async (
  req: Request<unknown, unknown, Routes["/availability/mine/exceptions"]["POST"]["body"]>,
  res: Response<Routes["/availability/mine/exceptions"]["POST"]["response"], Locals>
) => {
  res
    .status(201)
    .send(
      await availabilityServices.addMyException(
        callerPracticeId(res),
        callerDoctorId(res),
        req.body
      )
    );
};

export const deleteMyException = async (
  req: Request<Routes["/availability/mine/exceptions/:id"]["DELETE"]["params"]>,
  res: Response<Routes["/availability/mine/exceptions/:id"]["DELETE"]["response"], Locals>
) => {
  await availabilityServices.deleteMyException(
    callerPracticeId(res),
    callerDoctorId(res),
    req.params.id
  );
  res.status(200).send("OK");
};
