import { AuthMethods, AuthRouteTypes } from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import {
  getDuplicateFieldsError,
  handleDuplicateFieldsError,
} from "@nizar-repo/custom-router/errors";
import { createSecureToken } from "@nizar-repo/route-protection/secureJWT";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import createHttpError from "http-errors";
import Auth from "models/auth";
import User from "models/users";
import * as rolesServices from "services/roles";
import * as usersServices from "services/users";
import { UserWithRole } from "services/users";

import { isAccountEmailTaken, normaliseEmail } from "helpers/email";
import {
  burnPasswordCheck,
  hashPassword,
  verifyPassword,
} from "helpers/password";

type TokenResponse = AuthRouteTypes["/auth/classic/login/"]["POST"]["response"];

/** Same status and message whether the email is unknown or the password wrong. */
export const INVALID_CREDENTIALS_MESSAGE = "Invalid email or password";
const invalidCredentials = () =>
  createHttpError(401, INVALID_CREDENTIALS_MESSAGE);

/**
 * Issues an access token from the user and role as they are in the database
 * now, so a role or practice change takes effect at the next login or
 * refresh. Payload: `{ userId, email, role: { _id, name, accessResources[] },
 * practiceId? }`; `practiceId` is there only when the account has one.
 */
const issueToken = (user: UserWithRole): TokenResponse => {
  const payload: TokenPayloadType = {
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
    ...(user.practiceId && { practiceId: user.practiceId }),
  };
  return {
    accessToken: createSecureToken(payload),
    email: user.email,
    username: user.username,
  };
};

type ClassicAuth = { _id: unknown; password: string; userId: string };

/**
 * The classic auth to check a login against. Emails are case-insensitive, so
 * the lower-cased email is looked up. One exception keeps every account able
 * to log in: an auth whose stored email is still mixed-case (the start-up
 * migration left it alone because lower-casing it would collide with another
 * account, see helpers/seed/migrateAccountEmails.ts) is found by its exact
 * spelling, and the exact spelling wins. That auth is only ever compared
 * with its own password, so no spelling gives access to another account.
 */
export const findClassicAuth = async (
  email: string
): Promise<ClassicAuth | null> => {
  const typed = email.trim();
  const normalised = normaliseEmail(typed);
  if (typed !== normalised) {
    // The raw collection: the schema would lower-case a Mongoose filter.
    const exact = await Auth.collection.findOne(
      { email: typed, authMethod: AuthMethods.CLASSIC },
      { projection: { password: 1, userId: 1 } }
    );
    if (exact) return exact as unknown as ClassicAuth;
  }
  return Auth.findOne(
    { email: normalised, authMethod: AuthMethods.CLASSIC },
    { password: 1, userId: 1 }
  ).lean<ClassicAuth>();
};

export const classicSignIn = async ({
  email,
  password,
}: AuthRouteTypes["/auth/classic/login/"]["POST"]["body"]): Promise<TokenResponse> => {
  const auth = await findClassicAuth(email);
  if (!auth) {
    // Same work as a wrong password, so timing does not tell the email exists.
    await burnPasswordCheck(password);
    throw invalidCredentials();
  }

  const { valid, needsRehash } = await verifyPassword(password, auth.password);
  if (!valid) throw invalidCredentials();

  const user = await usersServices.findUserWithRole(auth.userId);
  if (!user) throw invalidCredentials();

  if (needsRehash) {
    // Legacy digest (or old scrypt parameters): replace it now that the
    // password is known. The filter keeps a concurrent change intact.
    await Auth.updateOne(
      { _id: auth._id, password: auth.password },
      { $set: { password: await hashPassword(password) } }
    );
  }

  return issueToken(user);
};

/**
 * Creates a new account, always with the USER role. An email that already
 * belongs to any user (with or without an auth, e.g. one an admin created
 * through POST /users) is refused like a duplicate: sign-up never attaches
 * to, or takes over, an existing user.
 */
export const classicSignUp = async ({
  email,
  password,
  username,
}: AuthRouteTypes["/auth/classic/sign-up/"]["POST"]["body"]): Promise<TokenResponse> => {
  const accountEmail = normaliseEmail(email);
  const emailTaken = () =>
    getDuplicateFieldsError(["email"], { keyValue: { email: accountEmail } });

  // In any capitalisation: Ann@x.com is taken when ann@x.com exists.
  if (await isAccountEmailTaken(accountEmail)) throw emailTaken();

  const passwordHash = await hashPassword(password);
  const userRole = await rolesServices.getRoleByName(DEFAULT_ROLES_NAMES.USER);

  let userId: string;
  try {
    // A concurrent sign-up or POST /users with the same email loses here on
    // the unique index and gets the same 400 naming email.
    const user = await User.create({
      email: accountEmail,
      username,
      roleId: userRole._id.toString(),
    });
    userId = user._id.toString();
  } catch (error) {
    throw handleDuplicateFieldsError(error);
  }

  let authId: string;
  try {
    const auth = await Auth.create({
      userId,
      email: accountEmail,
      password: passwordHash,
      authMethod: AuthMethods.CLASSIC,
    });
    authId = auth._id.toString();
  } catch (error) {
    await User.deleteOne({ _id: userId });
    throw handleDuplicateFieldsError(error);
  }
  await User.updateOne({ _id: userId }, { $push: { auths: authId } });

  const userWithRole = await usersServices.findUserWithRole(userId);
  if (!userWithRole) throw createHttpError(500, "Account was not created");
  return issueToken(userWithRole);
};

/** A fresh token for the caller, with the role re-read from the database. */
export const refreshAccessToken = async (
  userId: string
): Promise<TokenResponse> => {
  const user = await usersServices.findUserWithRole(userId);
  if (!user) throw createHttpError(401, "Account not found");
  return issueToken(user);
};
