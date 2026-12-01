import {
  AuthMethods,
  AuthRouteTypes,
  SessionTokens,
} from "@nizar-repo/auth-types";
import { DEFAULT_ROLES_NAMES } from "@nizar-repo/auth-types/enums/defaultRoles";
import {
  getDuplicateFieldsError,
  handleDuplicateFieldsError,
} from "@nizar-repo/custom-router/errors";
import { createAccessToken } from "@nizar-repo/route-protection/secureJWT";
import { TokenPayloadType } from "@nizar-repo/route-protection/tokenPayloadType";
import createHttpError from "http-errors";
import Auth from "models/auth";
import User from "models/users";
import * as emailLinksServices from "services/emailLinks";
import * as rolesServices from "services/roles";
import * as sessionsServices from "services/sessions";
import { LeanSession } from "services/sessions";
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

/** The one answer of POST /auth/refresh to any token that does not renew a session. */
export const INVALID_SESSION_MESSAGE = "Session expired. Please sign in again.";
export const invalidSession = () => createHttpError(401, INVALID_SESSION_MESSAGE);

/** What the caller of login, sign-up or refresh is told about its client. */
export interface ClientInfo {
  userAgent?: string;
}

/**
 * Issues an access token from the user and role as they are in the database
 * now, so a role or practice change takes effect at the next login or
 * refresh. Payload: `{ userId, email, role: { _id, name, accessResources[] },
 * practiceId?, emailConfirmed, sid }`; `practiceId` is there only when the
 * account has one, `emailConfirmed` says whether its address is confirmed,
 * `sid` is the session's id.
 */
const issueTokens = (
  user: UserWithRole,
  session: LeanSession,
  refreshToken?: string
): SessionTokens => {
  const payload: TokenPayloadType = {
    userId: user._id.toString(),
    email: user.email,
    role: user.role,
    ...(user.practiceId && { practiceId: user.practiceId }),
    // Read from the database at every login and renewal, like the role.
    emailConfirmed: Boolean(user.emailConfirmedAt),
    sid: session._id.toString(),
  };
  const access = createAccessToken(payload);
  return {
    accessToken: access.token,
    accessTokenExpiresAt: access.expiresAt.toISOString(),
    ...(refreshToken && { refreshToken }),
    refreshTokenExpiresAt: session.expiresAt.toISOString(),
    email: user.email,
    username: user.username,
  };
};

/** A new session for `user`, and its tokens. */
const startSession = async (
  user: UserWithRole,
  client: ClientInfo
): Promise<TokenResponse> => {
  const { session, refreshToken } = await sessionsServices.createSession(
    user._id.toString(),
    { userAgent: client.userAgent }
  );
  return { ...issueTokens(user, session), refreshToken };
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

export const classicSignIn = async (
  { email, password }: AuthRouteTypes["/auth/classic/login/"]["POST"]["body"],
  client: ClientInfo = {}
): Promise<TokenResponse> => {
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
    // An older scheme (or old scrypt parameters): store the current scheme
    // now that the typed password is known. The filter keeps a concurrent
    // change intact.
    await Auth.updateOne(
      { _id: auth._id, password: auth.password },
      { $set: { password: await hashPassword(password) } }
    );
  }

  return startSession(user, client);
};

/**
 * Creates a new account, always with the USER role. An email that already
 * belongs to any user (with or without an auth, e.g. one an admin created
 * through POST /users) is refused like a duplicate: sign-up never attaches
 * to, or takes over, an existing user.
 */
export const classicSignUp = async (
  {
    email,
    password,
    username,
  }: AuthRouteTypes["/auth/classic/sign-up/"]["POST"]["body"],
  client: ClientInfo = {}
): Promise<TokenResponse> => {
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

  // The account exists: its confirmation link is issued and queued in the
  // background. Not awaited, so the notifications API being down or slow
  // never fails or slows the sign-up (the account can ask for a new link).
  void emailLinksServices.sendConfirmationLinkInBackground(userId, accountEmail);

  const userWithRole = await usersServices.findUserWithRole(userId);
  if (!userWithRole) throw createHttpError(500, "Account was not created");
  return startSession(userWithRole, client);
};

/**
 * Renews a session from its refresh token (services/sessions): a new access
 * token with the role and practice re-read from the database, and the
 * rotated refresh token when this renewal rotated it. Any token that does
 * not renew a session is the same 401.
 */
export const refresh = async (refreshToken: unknown): Promise<SessionTokens> => {
  try {
    const renewal = await sessionsServices.refreshSession(refreshToken);
    return issueTokens(renewal.user, renewal.session, renewal.refreshToken);
  } catch (error) {
    if (error instanceof sessionsServices.InvalidRefreshToken)
      throw invalidSession();
    throw error;
  }
};

/** Ends the session of a refresh token; anything else changes nothing. */
export const logout = async (refreshToken: unknown) => {
  await sessionsServices.revokeByRefreshToken(refreshToken);
};

/** Ends every session of the account. */
export const logoutAll = async (userId: string) => {
  await sessionsServices.revokeUserSessions(userId, "logout-all");
};
