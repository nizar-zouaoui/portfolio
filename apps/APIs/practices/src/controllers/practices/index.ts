import { PracticeRouteTypes } from "@nizar-repo/practices-types";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { ValidPaginationQuery } from "@nizar-repo/shared-types/validation";
import { Request, Response } from "express";
import * as practiceServices from "services/practices";

type Locals = { token: TokenPayloadType };

/** The service route of the medical-histories API: the names a booking email shows. */
export const getEmailDetails = async (
  req: Request<{ id: string }, unknown, unknown, { doctorId?: string }>,
  res: Response<practiceServices.PracticeEmailDetails, Locals>
) => {
  res
    .status(200)
    .send(await practiceServices.getEmailDetails(req.params.id, req.query.doctorId));
};

export const getMyPractice = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<PracticeRouteTypes["/practices/mine"]["GET"]["response"], Locals>
) => {
  // The practice comes from the token only, never from the request.
  const response = await practiceServices.getMyPractice(res.locals.token.practiceId);
  res.status(200).send(response);
};

export const updateMyPractice = async (
  req: Request<
    unknown,
    unknown,
    PracticeRouteTypes["/practices/mine"]["PATCH"]["body"],
    unknown
  >,
  res: Response<PracticeRouteTypes["/practices/mine"]["PATCH"]["response"], Locals>
) => {
  await practiceServices.updateMyPractice(res.locals.token.practiceId, req.body);
  res.status(200).send("OK");
};

export const getPractices = async (
  _: Request<
    unknown,
    unknown,
    unknown,
    PracticeRouteTypes["/practices/"]["GET"]["query"]
  >,
  res: Response<
    PracticeRouteTypes["/practices/"]["GET"]["response"],
    Locals & { pagination: ValidPaginationQuery }
  >
) => {
  // Validated and defaulted by getPracticesValidator.
  const response = await practiceServices.getPractices(res.locals.pagination);
  res.status(200).send(response);
};

export const getPracticeById = async (
  req: Request<
    PracticeRouteTypes["/practices/:id"]["GET"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<PracticeRouteTypes["/practices/:id"]["GET"]["response"], Locals>
) => {
  const response = await practiceServices.getPracticeById(req.params.id);
  res.status(200).send(response);
};

export const updatePracticeStatus = async (
  req: Request<
    PracticeRouteTypes["/practices/:id/status"]["PATCH"]["params"],
    unknown,
    PracticeRouteTypes["/practices/:id/status"]["PATCH"]["body"],
    unknown
  >,
  res: Response<
    PracticeRouteTypes["/practices/:id/status"]["PATCH"]["response"],
    Locals
  >
) => {
  await practiceServices.updatePracticeStatus(req.params.id, req.body.status);
  res.status(200).send("OK");
};
