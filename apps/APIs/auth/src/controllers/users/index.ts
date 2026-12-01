import { UserRouteTypes } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { getDuplicateFieldsError } from "@nizar-repo/custom-router/errors";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { clientAddress, tooManyAttempts } from "controllers/auth";
import { Request, Response } from "express";
import createHttpError from "http-errors";
import * as emailLinksServices from "services/emailLinks";
import * as usersServices from "services/users";

import { isAccountEmailTaken, normaliseEmail } from "helpers/email";
import { beginEmailLinkRequest, beginLoginAttempt } from "helpers/rateLimit";

type Locals = { token: TokenPayloadType };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const callerOf = (res: Response<any, Locals>) => ({
  userId: res.locals.token.userId,
  roleName: res.locals.token.role.name,
});

export const getUsers = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<UserRouteTypes["/users/"]["GET"]["response"]>
) => {
  const users = await usersServices.getUsers();
  res.status(200).send(users);
};

export const createUser = async (
  req: Request<
    unknown,
    unknown,
    UserRouteTypes["/users/"]["POST"]["body"],
    unknown
  >,
  res: Response<UserRouteTypes["/users/"]["POST"]["response"], Locals>
) => {
  await usersServices.createUser(req.body, callerOf(res));
  res.status(201).send("OK");
};

export const getMe = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<UserRouteTypes["/users/me"]["GET"]["response"], Locals>
) => {
  // Every account may read itself, GOD included.
  const user = await usersServices.getFullUserById(res.locals.token.userId, {
    includeGod: true,
  });
  res.status(200).send(user);
};

/**
 * PATCH /users/me. Username and the profile fields are written as they are;
 * never the role or practice. A new email is never written as the login
 * address here (A35): it needs the current password in the same request
 * (checked first, counted like a login: a wrong one keeps its count, and too
 * many are a 429), counts on the email-link limits (before anything about the address is looked up), must be free, and then
 * becomes the account's pending address (services/emailLinks). Nothing is
 * written when any of these checks fails.
 */
export const updateMe = async (
  req: Request<
    unknown,
    unknown,
    UserRouteTypes["/users/me"]["PATCH"]["body"],
    unknown
  >,
  res: Response<UserRouteTypes["/users/me"]["PATCH"]["response"], Locals>
) => {
  const { userId } = res.locals.token;
  const { email, currentPassword, ...fields } = req.body;
  const current = await usersServices.ownEmails(userId);
  const newEmail = typeof email === "string" ? normaliseEmail(email) : undefined;
  const changing = newEmail !== undefined && newEmail !== current.email;

  if (changing) {
    const address = clientAddress(req);
    const attempt = await beginLoginAttempt(address, current.email);
    if (!attempt.allowed) throw tooManyAttempts(res, attempt);
    let valid: boolean;
    try {
      valid = await usersServices.isCurrentPassword(userId, currentPassword);
    } catch (error) {
      await attempt.settle("cancelled");
      throw error;
    }
    await attempt.settle(valid ? "succeeded" : "failed");
    if (!valid) throw createHttpError(403, usersServices.PASSWORD_NOT_CORRECT_MESSAGE);
    // The link limit is taken before anything about the new address is looked
    // up, so a taken address costs the same as a free one and nobody can use
    // this route to find out which addresses have an account without limit.
    const linkRequest = await beginEmailLinkRequest(address, userId);
    if (!linkRequest.allowed) throw tooManyAttempts(res, linkRequest);
    if (await isAccountEmailTaken(newEmail, { exceptUserId: userId }))
      throw getDuplicateFieldsError(["email"], { keyValue: { email: newEmail } });
  }

  await usersServices.updateUser(userId, fields, {
    includeGod: true,
    allowProfile: true,
  });
  if (changing) await emailLinksServices.requestEmailChange(userId, newEmail);
  res.status(200).send("OK");
};

/** DELETE /users/me/pending-email: the pending change of address is cancelled. */
export const cancelPendingEmail = async (
  _: Request<unknown, unknown, unknown, unknown>,
  res: Response<UserRouteTypes["/users/me/pending-email"]["DELETE"]["response"], Locals>
) => {
  await emailLinksServices.cancelEmailChange(res.locals.token.userId);
  res.status(200).send("OK");
};

export const getUserById = async (
  req: Request<
    UserRouteTypes["/users/:id"]["GET"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<UserRouteTypes["/users/:id"]["GET"]["response"], Locals>
) => {
  const user = await usersServices.getFullUserById(req.params.id, {
    includeGod: res.locals.token.role.name === DEFAULT_ROLES_NAMES.GOD,
  });
  res.status(200).send(user);
};

export const updateUser = async (
  req: Request<
    UserRouteTypes["/users/:id"]["PATCH"]["params"],
    unknown,
    UserRouteTypes["/users/:id"]["PATCH"]["body"],
    unknown
  >,
  res: Response<UserRouteTypes["/users/:id"]["PATCH"]["response"], Locals>
) => {
  await usersServices.updateUserAsAdmin(req.params.id, req.body, callerOf(res));
  res.status(200).send("OK");
};

export const setPracticeMembership = async (
  req: Request<
    UserRouteTypes["/users/:id/practice-membership"]["POST"]["params"],
    unknown,
    UserRouteTypes["/users/:id/practice-membership"]["POST"]["body"],
    unknown
  >,
  res: Response<
    UserRouteTypes["/users/:id/practice-membership"]["POST"]["response"],
    Locals
  >
) => {
  await usersServices.setPracticeMembership(req.params.id, req.body.practiceId);
  res.status(200).send("OK");
};

export const getUserContact = async (
  req: Request<
    UserRouteTypes["/users/:id/contact"]["GET"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<UserRouteTypes["/users/:id/contact"]["GET"]["response"], Locals>
) => {
  const contact = await usersServices.getUserContact(req.params.id);
  res.status(200).send(contact);
};

export const getEmailConfirmation = async (
  req: Request<
    UserRouteTypes["/users/:id/email-confirmation"]["GET"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<UserRouteTypes["/users/:id/email-confirmation"]["GET"]["response"], Locals>
) => {
  res.status(200).send(await usersServices.getEmailConfirmation(req.params.id));
};

export const deleteUser = async (
  req: Request<
    UserRouteTypes["/users/:id"]["DELETE"]["params"],
    unknown,
    unknown,
    unknown
  >,
  res: Response<UserRouteTypes["/users/:id"]["DELETE"]["response"], Locals>
) => {
  await usersServices.deleteUser(req.params.id, callerOf(res));
  res.status(200).send("OK");
};
