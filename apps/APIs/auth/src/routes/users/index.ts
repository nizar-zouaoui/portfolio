import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import { authenticate, protectRoute } from "@nizar-repo/route-protection";
import * as usersController from "controllers/users";
import { router } from "init";
import * as usersValidator from "validators/users";

const BASE_ROUTE = "/users";

// Self-service: any valid token, whatever the role. Declared before /:id.
router.get(`${BASE_ROUTE}/me`, authenticate(), usersController.getMe);
router.patch(
  `${BASE_ROUTE}/me`,
  authenticate(),
  ...usersValidator.updateMeValidator,
  validateRequest,
  usersController.updateMe
);

// Administrators only: *_ALL privileges on USERS, which only GOD holds among
// the default roles.
router.get(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.USERS),
  usersController.getUsers
);
router.post(
  `${BASE_ROUTE}/`,
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.USERS),
  ...usersValidator.createUserValidator,
  validateRequest,
  usersController.createUser
);
router.get(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.USERS),
  ...usersValidator.getUserByIdValidator,
  validateRequest,
  usersController.getUserById
);
router.patch(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.USERS),
  ...usersValidator.updateUserValidator,
  validateRequest,
  usersController.updateUser
);
router.delete(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.DELETE_ALL, RESOURCE.USERS),
  ...usersValidator.deleteUserValidator,
  validateRequest,
  usersController.deleteUser
);
export default router;
