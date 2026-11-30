import { ActRouteTypes } from "@nizar-repo/medical-histories-types";
import { callerPracticeId } from "@nizar-repo/route-protection";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { ValidPaginationQuery } from "@nizar-repo/shared-types/validation";
import { Request, Response } from "express";
import * as actServices from "services/acts";

export const getActsPaginated = async (
  _: Request<
    unknown,
    unknown,
    unknown,
    ActRouteTypes["/acts/"]["GET"]["query"]
  >,
  res: Response<
    ActRouteTypes["/acts/"]["GET"]["response"],
    {
      token: TokenPayloadType;
      pagination: ValidPaginationQuery;
      archived: boolean;
    }
  >
) => {
  // Validated and defaulted by getActDataValidator.
  const response = await actServices.getActsPaginated(
    callerPracticeId(res),
    res.locals.pagination,
    { archived: res.locals.archived }
  );
  res.status(200).send(response);
};

export const getActById = async (
  req: Request<
    ActRouteTypes["/acts/:id"]["GET"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<
    ActRouteTypes["/acts/:id"]["GET"]["response"],
    { token: TokenPayloadType }
  >
) => {
  const response = await actServices.getActById(callerPracticeId(res), req.params.id);
  res.status(200).send(response);
};

export const addAct = async (
  req: Request<
    unknown,
    unknown,
    ActRouteTypes["/acts/"]["POST"]["body"],
    unknown
  >,
  res: Response<
    ActRouteTypes["/acts/"]["POST"]["response"],
    { token: TokenPayloadType }
  >
) => {
  await actServices.addAct(callerPracticeId(res), req.body);
  res.status(201).send("OK");
};

export const updateAct = async (
  req: Request<
    ActRouteTypes["/acts/:id"]["PATCH"]["params"],
    unknown,
    ActRouteTypes["/acts/:id"]["PATCH"]["body"],
    unknown
  >,
  res: Response<
    ActRouteTypes["/acts/:id"]["PATCH"]["response"],
    { token: TokenPayloadType }
  >
) => {
  await actServices.updateAct(callerPracticeId(res), req.params.id, req.body);
  res.status(200).send("OK");
};

/** DELETE /acts/:id archives the act (idempotent); nothing is deleted. */
export const deleteActData = async (
  req: Request<
    ActRouteTypes["/acts/:id"]["DELETE"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<
    ActRouteTypes["/acts/:id"]["DELETE"]["response"],
    { token: TokenPayloadType }
  >
) => {
  await actServices.archiveAct(callerPracticeId(res), req.params.id);
  res.status(200).send("OK");
};

export const restoreAct = async (
  req: Request<
    ActRouteTypes["/acts/:id/restore"]["POST"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<
    ActRouteTypes["/acts/:id/restore"]["POST"]["response"],
    { token: TokenPayloadType }
  >
) => {
  await actServices.restoreAct(callerPracticeId(res), req.params.id);
  res.status(200).send("OK");
};
