import { DoctorProfileRouteTypes } from "@nizar-repo/practices-types";
import { callerPracticeId } from "@nizar-repo/route-protection";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { Request, Response } from "express";
import * as profileServices from "services/doctorProfiles";

type Locals = { token: TokenPayloadType; practiceId: string };
type Routes = DoctorProfileRouteTypes;

/** The owner of the profile: the account and practice from the token only. */
const owner = <T>(res: Response<T, Locals>) => ({
  userId: res.locals.token.userId,
  practiceId: callerPracticeId(res),
});

export const getMyProfile = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<Routes["/doctor-profiles/mine"]["GET"]["response"], Locals>
) => {
  const profile = await profileServices.getMyProfile(owner(res));
  res.status(200).send(profile);
};

export const saveMyProfile = async (
  req: Request<unknown, unknown, Routes["/doctor-profiles/mine"]["PUT"]["body"], unknown>,
  res: Response<Routes["/doctor-profiles/mine"]["PUT"]["response"], Locals>
) => {
  const { created, profile } = await profileServices.saveMyProfile(owner(res), req.body);
  res.status(created ? 201 : 200).send(profile);
};
