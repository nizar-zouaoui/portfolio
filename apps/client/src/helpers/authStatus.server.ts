// Server code only: reads the token-signing secret. Importing this module
// from a Client Component fails the build (Next resolves "server-only" to a
// module that throws in browser bundles). The variable has no NEXT_PUBLIC_
// prefix, so Next never inlines its value into browser code either.
import { ACCESS_TOKEN_COOKIE } from "@nizar-repo/auth-types/security/cookies";
import "server-only";

import { cookies } from "next/headers";

import verifyJwt from "./verify-jwt";

/** The variable this app read the secret from before; never read for the secret. */
export const OLD_SECRET_VARIABLE = "NEXT_PUBLIC_JWT_SECRET_KEY";

export const RENAMED_SECRET_MESSAGE =
  "NEXT_PUBLIC_JWT_SECRET_KEY is no longer read: rename it to JWT_SECRET_KEY " +
  "in apps/client/.env (the same name and value the APIs use). Until then " +
  "every visitor is treated as signed out.";

let warnedAboutOldName = false;

/**
 * The secret the APIs sign tokens with (JWT_SECRET_KEY), or undefined. When
 * only the old variable is set, logs one error on the server telling the
 * developer to rename it, and still returns undefined: the old name is
 * never used.
 */
export const jwtSecret = (
  env: Record<string, string | undefined> = process.env
): string | undefined => {
  const secret = env.JWT_SECRET_KEY;
  if (secret) return secret;
  if (env[OLD_SECRET_VARIABLE] && !warnedAboutOldName) {
    warnedAboutOldName = true;
    console.error(RENAMED_SECRET_MESSAGE);
  }
  return undefined;
};

/**
 * Server-side authentication check using httpOnly cookies
 * @returns Promise<boolean> - true if authenticated, false otherwise
 */
export const isAuthenticated = async (): Promise<boolean> => {
  try {
    const secret = jwtSecret();
    if (!secret) {
      return false;
    }

    const authSession = (await cookies()).get(ACCESS_TOKEN_COOKIE);
    const token = authSession?.value;

    if (!token) {
      return false;
    }

    const isValid = await verifyJwt(token, secret);

    return isValid;
  } catch (error) {
    return false;
  }
};
