import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute, requirePractice } from "@nizar-repo/route-protection";
import * as medicalHistoriesController from "controllers/medical-histories";
import { router } from "init";
import * as medicalHistoriesValidator from "validators/medical-histories";

const BASE_ROUTE = "/medical-histories";

// Every route: a valid token (401), the privilege (403), then a practice in
// the token (403 "No practice"); handlers only ever see that practice's data.

router.get(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.READ, RESOURCE.MEDICAL_HISTORIES),
  requirePractice(),
  ...medicalHistoriesValidator.getMedicalHistoryDataByIdValidator,
  validateRequest,
  medicalHistoriesValidator.getMedicalHistoryPaginationValidator,
  medicalHistoriesController.getMedicalHistoryDataById
);
router.post(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.WRITE, RESOURCE.MEDICAL_HISTORIES),
  requirePractice(),
  ...medicalHistoriesValidator.addMedicalHistoryDataValidator,
  validateRequest,
  medicalHistoriesController.addMedicalHistoryData
);

router.delete(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.DELETE, RESOURCE.MEDICAL_HISTORIES),
  requirePractice(),
  ...medicalHistoriesValidator.deleteMedicalHistoryDataValidator,
  validateRequest,
  medicalHistoriesController.deleteMedicalHistoryData
);
export default router;
