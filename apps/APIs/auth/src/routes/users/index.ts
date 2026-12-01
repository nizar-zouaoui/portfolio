import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { validateRequest } from "@nizar-repo/custom-router";
import {
  authenticate,
  protectRoute,
  requireService,
} from "@nizar-repo/route-protection";
import * as usersController from "controllers/users";
import { router } from "init";
import * as usersValidator from "validators/users";

const BASE_ROUTE = "/users";

/** The service name the practices API mints its service tokens with. */
export const PRACTICES_SERVICE_NAME = "practices";
/** The service name the notifications API mints its service tokens with. */
export const NOTIFICATIONS_SERVICE_NAME = "notifications";
/** The service name the medical-histories API mints its service tokens with. */
export const MEDICAL_HISTORIES_SERVICE_NAME = "medical-histories";

// Self-service: any valid token, whatever the role. Declared before /:id.
router.get(`${BASE_ROUTE}/me`, authenticate(), usersController.getMe);
router.patch(
  `${BASE_ROUTE}/me`,
  authenticate(),
  ...usersValidator.updateMeValidator,
  validateRequest,
  usersController.updateMe
);
router.delete(`${BASE_ROUTE}/me/pending-email`, authenticate(), usersController.cancelPendingEmail);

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
// Service route: the practices API, when an administrator approves a doctor
// application, makes the applicant a DOCTOR of the new practice. Only that
// API's short-lived service token passes: it alone carries WRITE_ALL on
// PRACTICE_MEMBERSHIPS (no role has it), and requireService also refuses any
// token that is not the practices service's own, GOD included.
router.post(
  `${BASE_ROUTE}/:id/practice-membership`,
  protectRoute(ACCESS_PRIVILEGE.WRITE_ALL, RESOURCE.PRACTICE_MEMBERSHIPS),
  requireService(PRACTICES_SERVICE_NAME),
  ...usersValidator.setPracticeMembershipValidator,
  validateRequest,
  usersController.setPracticeMembership
);
// Service route: the notifications API reads the address and names of the
// account an email goes to, at send time (the address is never taken from
// the service that queued the email). Only that API's short-lived service
// token passes: it alone carries READ_ALL on USER_CONTACTS (no role has it),
// and requireService also refuses any token that is not the notifications
// service's own, GOD included.
router.get(
  `${BASE_ROUTE}/:id/contact`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.USER_CONTACTS),
  requireService(NOTIFICATIONS_SERVICE_NAME),
  ...usersValidator.getUserContactValidator,
  validateRequest,
  usersController.getUserContact
);
// Service route: the medical-histories API, when a practice links an
// account to a patient record, asks whether the account's address is
// confirmed now, and is answered that one boolean. Only that API's
// short-lived service token passes: it alone carries READ_ALL on
// EMAIL_CONFIRMATIONS (no role has it), and requireService also refuses any
// token that is not the medical-histories service's own, GOD included.
router.get(
  `${BASE_ROUTE}/:id/email-confirmation`,
  protectRoute(ACCESS_PRIVILEGE.READ_ALL, RESOURCE.EMAIL_CONFIRMATIONS),
  requireService(MEDICAL_HISTORIES_SERVICE_NAME),
  ...usersValidator.getEmailConfirmationValidator,
  validateRequest,
  usersController.getEmailConfirmation
);
router.delete(
  `${BASE_ROUTE}/:id`,
  protectRoute(ACCESS_PRIVILEGE.DELETE_ALL, RESOURCE.USERS),
  ...usersValidator.deleteUserValidator,
  validateRequest,
  usersController.deleteUser
);
export default router;
