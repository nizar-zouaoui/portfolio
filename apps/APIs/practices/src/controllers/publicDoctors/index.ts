import { DoctorProfileRouteTypes } from "@nizar-repo/practices-types";
import { Request, Response } from "express";
import * as profileServices from "services/doctorProfiles";
import { ValidPublicDoctorsQuery } from "validators/doctorProfiles";

type Routes = DoctorProfileRouteTypes;

export const searchDoctors = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<
    Routes["/public/doctors"]["GET"]["response"],
    { publicQuery: ValidPublicDoctorsQuery }
  >
) => {
  // Validated and defaulted by publicDoctorsQueryValidator.
  const { filters, page, limit } = res.locals.publicQuery;
  res.status(200).send(await profileServices.searchPublicDoctors(filters, page, limit));
};

export const getDoctorsById = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<Routes["/public/doctors-by-id"]["GET"]["response"], { doctorIds: string[] }>
) => {
  // Validated, lower-cased and de-duplicated by doctorsByIdQueryValidator.
  res.status(200).send(await profileServices.getPublicDoctorsById(res.locals.doctorIds));
};

export const getDoctor = async (
  req: Request<Routes["/public/doctors/:slug"]["GET"]["params"], unknown, unknown, unknown>,
  res: Response<Routes["/public/doctors/:slug"]["GET"]["response"]>
) => {
  res.status(200).send(await profileServices.getPublicDoctor(req.params.slug));
};
