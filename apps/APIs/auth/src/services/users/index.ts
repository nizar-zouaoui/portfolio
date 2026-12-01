import {
  FullUserType,
  USER_PROFILE_FIELDS,
  UserContact,
  UserProfileUpdate,
  UserRouteTypes,
} from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import {
  getDuplicateFieldsError,
  handleDuplicateFieldsError,
} from "@nizar-repo/custom-router/errors";
import { pick } from "@nizar-repo/custom-router/pick";
import createHttpError from "http-errors";
import Auth from "models/auth";
import Role from "models/roles";
import User from "models/users";
import { isValidObjectId, QueryFilter } from "mongoose";
import * as rolesServices from "services/roles";
import { Caller } from "services/roles";
import { revokeUserSessions } from "services/sessions/revoke";

import { isAccountEmailTaken, normaliseEmail } from "helpers/email";
import getFullUserAggregation from "helpers/getFullUserAggregation";
import getUserWithRoleAggregation from "helpers/getUserWithRoleAggregation";

/** The fields a profile update may write. */
export const UPDATABLE_USER_FIELDS = ["username", "email"] as const;

/** The allowed fields, with the email normalised (helpers/email.ts). */
const userFields = (
  userData: Partial<Record<(typeof UPDATABLE_USER_FIELDS)[number], string>>
) => {
  const fields = pick(userData, UPDATABLE_USER_FIELDS);
  if (typeof fields.email === "string") fields.email = normaliseEmail(fields.email);
  return fields;
};

const emailTaken = (email: string) =>
  getDuplicateFieldsError(["email"], { keyValue: { email } });

const isGod = (roleName: string) => roleName === DEFAULT_ROLES_NAMES.GOD;

const godRoleId = async () =>
  (await rolesServices.getRoleByName(DEFAULT_ROLES_NAMES.GOD))._id.toString();

/** Every account except GOD accounts. */
export const getUsers = async () =>
  User.find({ roleId: { $ne: await godRoleId() } }).lean();

/**
 * A user with its role and auths (no password). GOD accounts are found only
 * when `includeGod` is set (the caller is GOD or is that account).
 */
export const getFullUserById = async (
  userId: string,
  { includeGod = false }: { includeGod?: boolean } = {}
): Promise<FullUserType> => {
  if (!isValidObjectId(userId)) throw createHttpError(404, "User not found!");
  const excludedRoleId = includeGod ? undefined : await godRoleId();
  const [user] = await User.aggregate<FullUserType>(
    getFullUserAggregation(userId, excludedRoleId)
  );
  if (!user) throw createHttpError(404, "User not found!");
  return user;
};

export type UserWithRole = Omit<FullUserType, "auths">;

/** The user and role a token is issued from, or undefined. */
export const findUserWithRole = async (
  userId: string
): Promise<UserWithRole | undefined> => {
  if (!isValidObjectId(userId)) return undefined;
  const [user] = await User.aggregate<UserWithRole>(
    getUserWithRoleAggregation(userId)
  );
  return user;
};

export const createUser = async (
  userData: UserRouteTypes["/users/"]["POST"]["body"],
  caller: Caller
) => {
  const role = userData.roleId
    ? await Role.findById(userData.roleId).lean()
    : await rolesServices.getRoleByName(DEFAULT_ROLES_NAMES.USER);
  if (!role) throw createHttpError(404, "Role Not Found!");
  if (role.name === DEFAULT_ROLES_NAMES.GOD && !isGod(caller.roleName))
    throw createHttpError(403, "Only GOD can assign the GOD role");

  const fields = userFields(userData);
  if (fields.email !== undefined && (await isAccountEmailTaken(fields.email)))
    throw emailTaken(fields.email);
  try {
    await User.create({
      ...fields,
      roleId: role._id.toString(),
    });
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }
};

/**
 * The profile change the account asked for (PATCH /users/me only), after the
 * validators normalised it: a text sets a field, null clears it; anything
 * else is ignored.
 */
const profileChange = (userData: UserProfileUpdate) => {
  const set: Record<string, string> = {};
  const unset: Record<string, ""> = {};
  for (const field of USER_PROFILE_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(userData, field)) continue;
    const value = userData[field];
    if (value === null) unset[field] = "";
    else if (typeof value === "string") set[field] = value;
  }
  return { set, unset };
};

/**
 * The practice change an admin asked for: a lower-cased id to set, null to
 * clear, undefined to leave as it is.
 */
const practiceChange = (
  userData: UserRouteTypes["/users/:id"]["PATCH"]["body"]
): string | null | undefined => {
  if (!Object.prototype.hasOwnProperty.call(userData, "practiceId")) return undefined;
  const { practiceId } = userData;
  if (practiceId === null) return null;
  return typeof practiceId === "string" ? practiceId.toLowerCase() : undefined;
};

/**
 * Updates username and/or email; nothing else in `userData` is written,
 * except `practiceId` when `allowPracticeId` is set (the admin route only:
 * an id sets it, null removes it) and the profile fields when `allowProfile`
 * is set (PATCH /users/me only: a value sets one, null clears it). A new email also becomes the login email
 * of the user's auths. GOD accounts can only be changed by GOD (or by
 * themselves through /users/me).
 */
export const updateUser = async (
  id: string,
  userData: UserRouteTypes["/users/:id"]["PATCH"]["body"] & UserProfileUpdate,
  {
    includeGod,
    allowPracticeId = false,
    allowProfile = false,
  }: { includeGod: boolean; allowPracticeId?: boolean; allowProfile?: boolean }
) => {
  const update: Record<string, string> = userFields(userData);
  const practiceId = allowPracticeId ? practiceChange(userData) : undefined;
  if (typeof practiceId === "string") update.practiceId = practiceId;
  const profile = allowProfile ? profileChange(userData) : { set: {}, unset: {} };
  Object.assign(update, profile.set);
  const unset: Record<string, ""> = {
    ...profile.unset,
    ...(practiceId === null && { practiceId: "" as const }),
  };
  const match: QueryFilter<{ _id: string; roleId: string }> = { _id: id };
  if (!includeGod) match.roleId = { $ne: await godRoleId() };

  const user = await User.findOne(match);
  if (!user) throw createHttpError(404, "User Not Found!");

  if (update.email !== undefined && update.email !== user.email) {
    // Taken in any capitalisation by another account (its user or its auths).
    if (await isAccountEmailTaken(update.email, { exceptUserId: id }))
      throw emailTaken(update.email);
  }

  try {
    await User.updateOne(
      { _id: id },
      {
        $set: update,
        ...(Object.keys(unset).length > 0 && { $unset: unset }),
      },
      { runValidators: true }
    );
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }
  if (update.email !== undefined)
    await Auth.updateMany({ userId: id }, { $set: { email: update.email } });
};

/** The admin route: may also set or clear the account's practiceId. */
export const updateUserAsAdmin = async (
  id: string,
  userData: UserRouteTypes["/users/:id"]["PATCH"]["body"],
  caller: Caller
) =>
  updateUser(id, userData, {
    includeGod: isGod(caller.roleName),
    allowPracticeId: true,
  });

/**
 * Makes the account a DOCTOR of `practiceId` in one update (role and practice
 * together), for the practices API when a doctor application is approved.
 * Repeatable: the same practice again changes nothing and succeeds. The
 * update matches only an account that is not GOD and has no practice or
 * already this one, so a concurrent change can never be overwritten; when it
 * matches nothing, the account is re-read to answer 404 (no such account) or
 * 409 (a GOD account, or an account of another practice).
 */
export const setPracticeMembership = async (id: string, practiceId: string) => {
  const practice = practiceId.toLowerCase();
  const [godId, doctorRole] = await Promise.all([
    godRoleId(),
    rolesServices.getRoleByName(DEFAULT_ROLES_NAMES.DOCTOR),
  ]);
  const { matchedCount } = await User.updateOne(
    {
      _id: id,
      roleId: { $ne: godId },
      // null matches a missing practiceId too.
      $or: [{ practiceId: null }, { practiceId: practice }],
    },
    { $set: { roleId: doctorRole._id.toString(), practiceId: practice } },
    { runValidators: true }
  );
  if (matchedCount === 1) return;

  const user = await User.findById(id).lean();
  if (!user) throw createHttpError(404, "User Not Found!");
  if (user.roleId === godId)
    throw createHttpError(409, "A GOD account cannot be made a doctor of a practice");
  throw createHttpError(409, "The account already belongs to another practice");
};

/**
 * The address and names an email to the account needs (the notifications
 * API's service route), built field by field so nothing else of the account
 * can ever be answered. GOD accounts included: account notices go to them
 * too. 404 for an unknown account.
 */
export const getUserContact = async (id: string): Promise<UserContact> => {
  const user = await User.findById(id, { email: 1, username: 1, fullName: 1 }).lean();
  if (!user) throw createHttpError(404, "User Not Found!");
  return {
    email: user.email,
    username: user.username,
    ...(user.fullName ? { fullName: user.fullName } : {}),
  };
};

/**
 * Deletes a user and its auths, and ends its sessions at once (their
 * refresh tokens stop working; an access token already issued stays valid
 * until it expires). Nobody deletes their own account here.
 */
export const deleteUser = async (id: string, caller: Caller) => {
  if (id === caller.userId)
    throw createHttpError(409, "You cannot delete your own account");
  const match: QueryFilter<{ _id: string; roleId: string }> = { _id: id };
  if (!isGod(caller.roleName)) match.roleId = { $ne: await godRoleId() };

  const { deletedCount } = await User.deleteOne(match);
  if (!deletedCount) throw createHttpError(404, "User Not Found!");
  await Auth.deleteMany({ userId: id });
  await revokeUserSessions(id, "user-deleted");
};
