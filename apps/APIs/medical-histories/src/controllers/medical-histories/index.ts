import { MedicalHistoryRouteTypes } from "@nizar-repo/medical-histories-types";
import { callerPracticeId } from "@nizar-repo/route-protection";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { ValidPaginationQuery } from "@nizar-repo/shared-types/validation";
import { Request, Response } from "express";
import * as linkServices from "services/links";
import * as medicalHistoryServices from "services/medical-histories";

export const getMedicalHistoryDataById = async (
  req: Request<
    MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["params"],
    unknown,
    unknown,
    MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["query"]
  >,
  res: Response<
    MedicalHistoryRouteTypes["/medical-histories/:id"]["GET"]["response"],
    { token: TokenPayloadType; pagination: ValidPaginationQuery }
  >
) => {
  const appointments = await medicalHistoryServices.getMedicalHistoryDataById(
    callerPracticeId(res),
    req.params.id,
    res.locals.pagination
  );
  res.status(200).send(appointments);
};

export const addMedicalHistoryData = async (
  req: Request<
    unknown,
    unknown,
    MedicalHistoryRouteTypes["/medical-histories/"]["POST"]["body"],
    unknown
  >,
  res: Response<
    MedicalHistoryRouteTypes["/medical-histories/"]["POST"]["response"],
    { token: TokenPayloadType }
  >
) => {
  const medicalHistoryId = await medicalHistoryServices.addMedicalHistoryData(
    callerPracticeId(res)
  );
  res.status(201).send(medicalHistoryId);
};

export const deleteMedicalHistoryData = async (
  req: Request<
    MedicalHistoryRouteTypes["/medical-histories/:id"]["DELETE"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<
    MedicalHistoryRouteTypes["/medical-histories/:id"]["DELETE"]["response"],
    { token: TokenPayloadType }
  >
) => {
  await medicalHistoryServices.deleteMedicalHistoryData(
    callerPracticeId(res),
    req.params.id
  );
  res.status(200).send("OK");
};

export const unlinkMedicalHistory = async (
  req: Request<MedicalHistoryRouteTypes["/medical-histories/:id/link"]["DELETE"]["params"]>,
  res: Response<
    MedicalHistoryRouteTypes["/medical-histories/:id/link"]["DELETE"]["response"],
    { token: TokenPayloadType }
  >
) => {
  res
    .status(200)
    .send(await linkServices.unlinkMedicalHistory(callerPracticeId(res), req.params.id));
};
