import { AppointmentRouteTypes } from "@nizar-repo/medical-histories-types";
import { callerPracticeId } from "@nizar-repo/route-protection";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { Request, Response } from "express";
import * as calendarServices from "services/calendar";

type Route = AppointmentRouteTypes["/appointments/calendar"]["GET"];

/** The caller's practice only (the token's); `from` and `to` are validated. */
export const getCalendar = async (
  req: Request<unknown, unknown, unknown, { from: string; to: string }>,
  res: Response<Route["response"], { token: TokenPayloadType }>
) => {
  res
    .status(200)
    .send(
      await calendarServices.getPracticeCalendar(
        callerPracticeId(res),
        new Date(req.query.from),
        new Date(req.query.to)
      )
    );
};
