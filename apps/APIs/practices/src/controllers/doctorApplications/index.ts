import {
  DoctorApplicationRouteTypes,
  DoctorApplicationsQuery,
} from "@nizar-repo/practices-types";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { Request, Response } from "express";
import * as applicationServices from "services/doctorApplications";

type Locals = { token: TokenPayloadType };
type Routes = DoctorApplicationRouteTypes;

export const createApplication = async (
  req: Request<unknown, unknown, Routes["/applications/"]["POST"]["body"], unknown>,
  res: Response<Routes["/applications/"]["POST"]["response"], Locals>
) => {
  // The applicant, its email and its practice come from the token only.
  const { userId, email, practiceId } = res.locals.token;
  const application = await applicationServices.createApplication(
    { userId, email, practiceId },
    req.body
  );
  res.status(201).send(application);
};

export const getMyApplications = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<Routes["/applications/mine"]["GET"]["response"], Locals>
) => {
  const applications = await applicationServices.getMyApplications(
    res.locals.token.userId
  );
  res.status(200).send(applications);
};

export const getApplications = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<
    Routes["/applications/"]["GET"]["response"],
    Locals & { pagination: DoctorApplicationsQuery }
  >
) => {
  // Validated and defaulted by getApplicationsValidator.
  const response = await applicationServices.getApplications(res.locals.pagination);
  res.status(200).send(response);
};

export const getApplicationById = async (
  req: Request<Routes["/applications/:id"]["GET"]["params"], unknown, unknown, unknown>,
  res: Response<Routes["/applications/:id"]["GET"]["response"], Locals>
) => {
  const application = await applicationServices.getApplicationById(req.params.id);
  res.status(200).send(application);
};

export const approveApplication = async (
  req: Request<
    Routes["/applications/:id/approve"]["POST"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<Routes["/applications/:id/approve"]["POST"]["response"], Locals>
) => {
  const application = await applicationServices.approveApplication(
    req.params.id,
    res.locals.token.userId
  );
  res.status(200).send(application);
};

export const rejectApplication = async (
  req: Request<
    Routes["/applications/:id/reject"]["POST"]["params"],
    unknown,
    Routes["/applications/:id/reject"]["POST"]["body"],
    unknown
  >,
  res: Response<Routes["/applications/:id/reject"]["POST"]["response"], Locals>
) => {
  const application = await applicationServices.rejectApplication(
    req.params.id,
    req.body.reason,
    res.locals.token.userId
  );
  res.status(200).send(application);
};
