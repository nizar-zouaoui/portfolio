/**
 * What browser code may know about the signed-in account without holding a
 * token: the Next server reads the (verified) access token and answers these
 * claims from its session routes. They are for display and navigation only;
 * the APIs check the token on every request.
 */
export type SessionClaims = {
  userId: string;
  email: string;
  /** Known when the server just talked to the auth API (login, renewal), else null. */
  username: string | null;
  role: {
    name: string;
    accessResources: { resource: string; accessPrivilege: string }[];
  };
  /** The account's practice, or null. */
  practiceId: string | null;
  /**
   * Whether the account's email address was confirmed when the access token
   * was issued (login, sign-up, renewal). False for a token without the
   * claim (one issued before email confirmation existed).
   */
  emailConfirmed: boolean;
  /** When the current access token expires (ISO 8601): renew before then. */
  accessTokenExpiresAt: string;
  /** When the session ends unless it is used again (ISO 8601), when known, else null. */
  sessionExpiresAt: string | null;
};

const text = (value: unknown): string | null =>
  typeof value === "string" && value.length > 0 ? value : null;

/**
 * The claims of an access token's payload, allow-listed field by field
 * (never the session id, never anything else the payload may hold). Null
 * when the payload lacks what every token has.
 */
export const claimsFromPayload = (
  payload: unknown,
  extra: { username?: string | null; sessionExpiresAt?: string | null } = {}
): SessionClaims | null => {
  if (!payload || typeof payload !== "object") return null;
  const source = payload as Record<string, unknown>;
  const userId = text(source.userId);
  const email = text(source.email);
  const role = source.role as Record<string, unknown> | undefined;
  const roleName = text(role?.name);
  const exp = source.exp;
  if (!userId || !email || !roleName || typeof exp !== "number") return null;
  const listed: unknown = role?.accessResources;
  // (This package compiles to ES2015: no flatMap.)
  const accessResources: { resource: string; accessPrivilege: string }[] = [];
  if (Array.isArray(listed))
    for (const entry of listed as unknown[]) {
      const { resource, accessPrivilege } = (entry ?? {}) as Record<string, unknown>;
      if (typeof resource === "string" && typeof accessPrivilege === "string")
        accessResources.push({ resource, accessPrivilege });
    }
  return {
    userId,
    email,
    username: text(extra.username),
    role: { name: roleName, accessResources },
    practiceId: text(source.practiceId),
    emailConfirmed: source.emailConfirmed === true,
    accessTokenExpiresAt: new Date(exp * 1000).toISOString(),
    sessionExpiresAt: text(extra.sessionExpiresAt),
  };
};
