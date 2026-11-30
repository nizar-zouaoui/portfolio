import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute, requirePractice } from "@nizar-repo/route-protection";
import * as patientsController from "controllers/patients";
import { router } from "init";
import * as patientsValidator from "validators/patients";

const BASE_ROUTE = "/patients";

// Every route: a valid token (401), the privilege (403), then a practice in
// the token (403 "No practice"); handlers only ever see that practice's data.

router.get(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.PATIENTS),
  requirePractice(),
  patientsValidator.getPatientDataValidator,
  patientsController.getPatientData
);
// Possible matches for details someone gave (suggestions for the doctor;
// nothing is linked). Declared before /:id, which would take "matches".
router.get(
  `${BASE_ROUTE}/matches`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.PATIENTS),
  requirePractice(),
  ...patientsValidator.getPatientMatchesValidator,
  validateRequest,
  patientsController.getPatientMatches
);
router.get(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.PATIENTS),
  requirePractice(),
  ...patientsValidator.getPatientDataByIdValidator,
  validateRequest,
  patientsController.getPatientDataById
);
router.post(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.PATIENTS),
  requirePractice(),
  ...patientsValidator.addPatientDataValidator,
  validateRequest,
  patientsController.addPatientData
);
router.post(
  `${BASE_ROUTE}/bulk`,
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.PATIENTS),
  requirePractice(),
  ...patientsValidator.addPatientDataBulkValidator,
  validateRequest,
  patientsController.addPatientDataBulk
);
router.patch(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.PATIENTS),
  requirePractice(),
  ...patientsValidator.updatePatientDataValidator,
  validateRequest,
  patientsController.updatePatientData
);
// Archives the patient: no route deletes a patient (build step 6b).
router.delete(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.DELETE, RESOURCE.PATIENTS),
  requirePractice(),
  ...patientsValidator.deletePatientDataValidator,
  validateRequest,
  patientsController.deletePatientData
);
router.post(
  `${BASE_ROUTE}/:id/restore`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.PATIENTS),
  requirePractice(),
  ...patientsValidator.restorePatientDataValidator,
  validateRequest,
  patientsController.restorePatient
);
export default router;
