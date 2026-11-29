import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { protectRoute } from "@nizar-repo/route-protection";
import * as rolesController from "controllers/roles";
import { router } from "init";
import * as rolesValidator from "validators/roles";

const BASE_ROUTE = "/roles";

// Administrators only: every route needs an *_ALL privilege on ROLES, which
// only GOD holds among the default roles.
router.get(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.ROLES),
  rolesController.getRoles
);
router.post(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.ROLES),
  ...rolesValidator.createRoleValidator,
  validateRequest,
  rolesController.createRole
);
router.post(
  `${BASE_ROUTE}/assign-role`,
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.ROLES),
  ...rolesValidator.assignRoleValidator,
  validateRequest,
  rolesController.assignRole
);
router.get(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.ROLES),
  ...rolesValidator.getRoleByIdValidator,
  validateRequest,
  rolesController.getRoleById
);
router.patch(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.ROLES),
  ...rolesValidator.updateRoleValidator,
  validateRequest,
  rolesController.updateRole
);
router.delete(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.DELETE_ALL, RESOURCE.ROLES),
  ...rolesValidator.deleteRoleValidator,
  validateRequest,
  rolesController.deleteRole
);
export default router;
