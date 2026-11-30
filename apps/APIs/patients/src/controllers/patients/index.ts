import {
  PatientListFilter,
  PatientRouteTypes,
} from "@nizar-repo/patients-types";
import { callerPracticeId } from "@nizar-repo/route-protection";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { ValidPaginationQuery } from "@nizar-repo/shared-types/validation";
import { Request, Response } from "express";
import * as patientServices from "services/patients";

export const getPatientData = async (
  _: Request<
    unknown,
    unknown,
    unknown,
    PatientRouteTypes["/patients/"]["GET"]["query"]
  >,
  res: Response<
    PatientRouteTypes["/patients/"]["GET"]["response"],
    {
      token: TokenPayloadType;
      pagination: ValidPaginationQuery;
      patientFilter: PatientListFilter;
    }
  >
) => {
  // Validated and defaulted by getPatientDataValidator.
  const response = await patientServices.getPatientData(
    callerPracticeId(res),
    res.locals.pagination,
    res.locals.patientFilter
  );
  res.status(200).send(response);
};

/** Suggestions only: the query details were validated as single texts. */
export const getPatientMatches = async (
  req: Request<
    unknown,
    unknown,
    unknown,
    PatientRouteTypes["/patients/matches"]["GET"]["query"]
  >,
  res: Response<
    PatientRouteTypes["/patients/matches"]["GET"]["response"],
    { token: TokenPayloadType }
  >
) => {
  const { fullName, birthDate, phoneNumber, email } = req.query;
  res.status(200).send(
    await patientServices.getPatientMatches(callerPracticeId(res), {
      fullName,
      birthDate,
      phoneNumber,
      email,
    })
  );
};

export const getPatientDataById = async (
  req: Request<
    PatientRouteTypes["/patients/:id"]["GET"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<
    PatientRouteTypes["/patients/:id"]["GET"]["response"],
    { token: TokenPayloadType }
  >
) => {
  const response = await patientServices.getPatientDataById(
    callerPracticeId(res),
    req.params.id
  );
  res.status(200).send(response);
};

export const addPatientData = async (
  req: Request<
    unknown,
    unknown,
    PatientRouteTypes["/patients/"]["POST"]["body"],
    unknown
  >,
  res: Response<
    PatientRouteTypes["/patients/"]["POST"]["response"],
    { token: TokenPayloadType }
  >
) => {
  await patientServices.addPatientData(callerPracticeId(res), req.body);
  res.status(201).send("OK");
};

export const updatePatientData = async (
  req: Request<
    PatientRouteTypes["/patients/:id"]["PATCH"]["params"],
    unknown,
    PatientRouteTypes["/patients/:id"]["PATCH"]["body"],
    unknown
  >,
  res: Response<
    PatientRouteTypes["/patients/:id"]["PATCH"]["response"],
    { token: TokenPayloadType }
  >
) => {
  await patientServices.updatePatientData(
    callerPracticeId(res),
    req.params.id,
    req.body
  );
  res.status(200).send("OK");
};

/** DELETE /patients/:id archives the patient (idempotent); nothing is deleted. */
export const deletePatientData = async (
  req: Request<
    PatientRouteTypes["/patients/:id"]["DELETE"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<
    PatientRouteTypes["/patients/:id"]["DELETE"]["response"],
    { token: TokenPayloadType }
  >
) => {
  await patientServices.archivePatient(callerPracticeId(res), req.params.id);
  res.status(200).send("OK");
};

export const restorePatient = async (
  req: Request<
    PatientRouteTypes["/patients/:id/restore"]["POST"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<
    PatientRouteTypes["/patients/:id/restore"]["POST"]["response"],
    { token: TokenPayloadType }
  >
) => {
  await patientServices.restorePatient(callerPracticeId(res), req.params.id);
  res.status(200).send("OK");
};

export const addPatientDataBulk = async (
  req: Request<
    unknown,
    unknown,
    PatientRouteTypes["/patients/bulk"]["POST"]["body"],
    unknown
  >,
  res: Response<
    PatientRouteTypes["/patients/bulk"]["POST"]["response"],
    { token: TokenPayloadType }
  >
) => {
  await patientServices.addPatientDataBulk(callerPracticeId(res), req.body);
  res.status(201).send("OK");
};
