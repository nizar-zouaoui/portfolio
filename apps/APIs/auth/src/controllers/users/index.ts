import { UserRouteTypes } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import { Request, Response } from "express";
import * as usersServices from "services/users";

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

export const updateMe = async (
  req: Request<
    unknown,
    unknown,
    UserRouteTypes["/users/me"]["PATCH"]["body"],
    unknown
  >,
  res: Response<UserRouteTypes["/users/me"]["PATCH"]["response"], Locals>
) => {
  // Username, email and the profile fields only: never the role or practice.
  await usersServices.updateUser(res.locals.token.userId, req.body, {
    includeGod: true,
    allowProfile: true,
  });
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
