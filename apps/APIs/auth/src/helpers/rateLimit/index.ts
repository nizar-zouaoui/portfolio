/**
 * Rate limits of login and sign-up, so nobody can try passwords without
 * limit, and a flood of requests cannot make the API compute scrypt hashes
 * without limit either.
 *
 * | Limit                     | Counts                              | Default        |
 * | ------------------------- | ----------------------------------- | -------------- |
 * | login per email + address | failed logins for that email        | 5 in 15 min    |
 * |                           | (cleared from every address by a    |                |
 * |                           | password reset of that email)       |                |
 * | login per address         | failed logins for any email         | 30 in 15 min   |
 * | sign-up per address       | sign-up attempts (valid requests)   | 10 in 60 min   |
 * | refresh per address       | refresh requests that renew nothing | 60 in 15 min   |
 * | email confirm per address | confirmation links that confirm     | 20 in 15 min   |
 * |                           | nothing                             |                |
 * | email links per account   | links sent on request (send again,  | 3 in 60 min    |
 * |                           | a change of address)                |                |
 * | email links per address   | the same, from any account          | 20 in 60 min   |
 * | reset requests per email  | password reset links asked for one  | 3 in 60 min    |
 * |                           | email (any network address)         |                |
 * | reset requests per address| the same, for any email             | 20 in 60 min   |
 * | reset use per address     | reset links that reset nothing      | 20 in 15 min   |
 *
 * Configuration (whole numbers > 0; anything else logs a warning and uses
 * the default): RATE_LIMIT_LOGIN_PER_EMAIL, RATE_LIMIT_LOGIN_PER_ADDRESS,
 * RATE_LIMIT_LOGIN_WINDOW_MINUTES, RATE_LIMIT_SIGN_UP_PER_ADDRESS,
 * RATE_LIMIT_SIGN_UP_WINDOW_MINUTES, RATE_LIMIT_REFRESH_PER_ADDRESS,
 * RATE_LIMIT_REFRESH_WINDOW_MINUTES, RATE_LIMIT_EMAIL_CONFIRM_PER_ADDRESS,
 * RATE_LIMIT_EMAIL_CONFIRM_WINDOW_MINUTES, RATE_LIMIT_EMAIL_LINKS_PER_ACCOUNT,
 * RATE_LIMIT_EMAIL_LINKS_PER_ADDRESS, RATE_LIMIT_EMAIL_LINKS_WINDOW_MINUTES,
 * RATE_LIMIT_PASSWORD_FORGOT_PER_EMAIL, RATE_LIMIT_PASSWORD_FORGOT_PER_ADDRESS,
 * RATE_LIMIT_PASSWORD_FORGOT_WINDOW_MINUTES, RATE_LIMIT_PASSWORD_RESET_PER_ADDRESS,
 * RATE_LIMIT_PASSWORD_RESET_WINDOW_MINUTES.
 * They are read on every request.
 *
 * How a counter works: a fixed window that starts at its first count and
 * ends `window` later. The counters live in MongoDB (models/rateLimits), so
 * they survive restarts and reloads, and a TTL index deletes them after the
 * window. Their `_id` is a SHA-256 of the limit name and the subject (the
 * lower-cased email and the address), so no raw email is stored. A keyed
 * hash would add nothing here: the counters sit in the auth database next to
 * the accounts, whose emails are stored in clear.
 *
 * Every attempt is counted before it runs, with one atomic
 * `findOneAndUpdate` per counter (no read-then-write), and refused when the
 * count goes over the limit. So twenty simultaneous attempts cannot all slip
 * through before the first one is counted, and a refused attempt never
 * reaches the password check (no scrypt work). Afterwards the outcome
 * settles the counts: a failed login (401) keeps them; a successful login
 * deletes its email + address counter and gives back its address count;
 * any other outcome (a 500, for example) gives both back. A successful
 * password reset deletes every email + address counter of the account's
 * email (`clearFailedLoginsOf`; they carry a `group`, the SHA-256 of the
 * email alone), so the owner can sign in at once with the new password; the
 * per-address counters stay, so a reset never helps someone who guesses
 * passwords for many accounts from one place. Sign-up attempts
 * are kept whatever their outcome, because each one costs a hash. Refresh
 * attempts settle like logins without the email: a refresh that renewed a
 * session gives its count back, so only failed ones (unknown, expired or
 * revoked tokens) use up the limit.
 *
 * The answer to a refused request is the same whether the email exists or
 * not: 429 `{ message: "Too many attempts. Try again in N minutes.", ... }`
 * with `Retry-After` in seconds.
 */
import RateLimit from "models/rateLimits";
import { createHash } from "node:crypto";

import { normaliseEmail } from "helpers/email";
import logger from "helpers/logger";

export const RATE_LIMIT_DEFAULTS = {
  RATE_LIMIT_LOGIN_PER_EMAIL: 5,
  RATE_LIMIT_LOGIN_PER_ADDRESS: 30,
  RATE_LIMIT_LOGIN_WINDOW_MINUTES: 15,
  RATE_LIMIT_SIGN_UP_PER_ADDRESS: 10,
  RATE_LIMIT_SIGN_UP_WINDOW_MINUTES: 60,
  RATE_LIMIT_REFRESH_PER_ADDRESS: 60,
  RATE_LIMIT_REFRESH_WINDOW_MINUTES: 15,
  RATE_LIMIT_EMAIL_CONFIRM_PER_ADDRESS: 20,
  RATE_LIMIT_EMAIL_CONFIRM_WINDOW_MINUTES: 15,
  RATE_LIMIT_EMAIL_LINKS_PER_ACCOUNT: 3,
  RATE_LIMIT_EMAIL_LINKS_PER_ADDRESS: 20,
  RATE_LIMIT_EMAIL_LINKS_WINDOW_MINUTES: 60,
  RATE_LIMIT_PASSWORD_FORGOT_PER_EMAIL: 3,
  RATE_LIMIT_PASSWORD_FORGOT_PER_ADDRESS: 20,
  RATE_LIMIT_PASSWORD_FORGOT_WINDOW_MINUTES: 60,
  RATE_LIMIT_PASSWORD_RESET_PER_ADDRESS: 20,
  RATE_LIMIT_PASSWORD_RESET_WINDOW_MINUTES: 15,
} as const;

export type RateLimitSetting = keyof typeof RATE_LIMIT_DEFAULTS;

const warnedSettings = new Set<string>();

/** A positive whole number from the environment, else the default. */
export const readSetting = (
  env: NodeJS.ProcessEnv,
  name: RateLimitSetting
): number => {
  const fallback = RATE_LIMIT_DEFAULTS[name];
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (Number.isSafeInteger(value) && value > 0) return value;
  const warning = `${name}=${raw}`;
  if (!warnedSettings.has(warning)) {
    warnedSettings.add(warning);
    logger.warn(
      `${name} must be a whole number above 0 (got "${raw}"); using ${fallback}`
    );
  }
  return fallback;
};

export interface Limit {
  /** Part of the counter key, so two limits never share a counter. */
  name: string;
  max: number;
  windowMs: number;
}

const MINUTE = 60_000;

export const loginLimits = (env: NodeJS.ProcessEnv = process.env) => {
  const windowMs =
    readSetting(env, "RATE_LIMIT_LOGIN_WINDOW_MINUTES") * MINUTE;
  return {
    perEmail: {
      name: "login:email+address",
      max: readSetting(env, "RATE_LIMIT_LOGIN_PER_EMAIL"),
      windowMs,
    },
    perAddress: {
      name: "login:address",
      max: readSetting(env, "RATE_LIMIT_LOGIN_PER_ADDRESS"),
      windowMs,
    },
  } satisfies Record<string, Limit>;
};

export const signUpLimit = (env: NodeJS.ProcessEnv = process.env): Limit => ({
  name: "sign-up:address",
  max: readSetting(env, "RATE_LIMIT_SIGN_UP_PER_ADDRESS"),
  windowMs: readSetting(env, "RATE_LIMIT_SIGN_UP_WINDOW_MINUTES") * MINUTE,
});

export const refreshLimit = (env: NodeJS.ProcessEnv = process.env): Limit => ({
  name: "refresh:address",
  max: readSetting(env, "RATE_LIMIT_REFRESH_PER_ADDRESS"),
  windowMs: readSetting(env, "RATE_LIMIT_REFRESH_WINDOW_MINUTES") * MINUTE,
});

export const emailConfirmLimit = (env: NodeJS.ProcessEnv = process.env): Limit => ({
  name: "email-confirm:address",
  max: readSetting(env, "RATE_LIMIT_EMAIL_CONFIRM_PER_ADDRESS"),
  windowMs: readSetting(env, "RATE_LIMIT_EMAIL_CONFIRM_WINDOW_MINUTES") * MINUTE,
});

export const emailLinkLimits = (env: NodeJS.ProcessEnv = process.env) => {
  const windowMs = readSetting(env, "RATE_LIMIT_EMAIL_LINKS_WINDOW_MINUTES") * MINUTE;
  return {
    perAccount: {
      name: "email-links:account",
      max: readSetting(env, "RATE_LIMIT_EMAIL_LINKS_PER_ACCOUNT"),
      windowMs,
    },
    perAddress: {
      name: "email-links:address",
      max: readSetting(env, "RATE_LIMIT_EMAIL_LINKS_PER_ADDRESS"),
      windowMs,
    },
  } satisfies Record<string, Limit>;
};

export const passwordForgotLimits = (env: NodeJS.ProcessEnv = process.env) => {
  const windowMs = readSetting(env, "RATE_LIMIT_PASSWORD_FORGOT_WINDOW_MINUTES") * MINUTE;
  return {
    perEmail: {
      name: "password-forgot:email",
      max: readSetting(env, "RATE_LIMIT_PASSWORD_FORGOT_PER_EMAIL"),
      windowMs,
    },
    perAddress: {
      name: "password-forgot:address",
      max: readSetting(env, "RATE_LIMIT_PASSWORD_FORGOT_PER_ADDRESS"),
      windowMs,
    },
  } satisfies Record<string, Limit>;
};

export const passwordResetLimit = (env: NodeJS.ProcessEnv = process.env): Limit => ({
  name: "password-reset:address",
  max: readSetting(env, "RATE_LIMIT_PASSWORD_RESET_PER_ADDRESS"),
  windowMs: readSetting(env, "RATE_LIMIT_PASSWORD_RESET_WINDOW_MINUTES") * MINUTE,
});

/** The counter `_id`: SHA-256 hex of the limit name and the subject parts. */
export const counterKey = (limit: Pick<Limit, "name">, ...subject: string[]) =>
  createHash("sha256")
    .update([limit.name, ...subject].join("\n"))
    .digest("hex");

export interface Count {
  key: string;
  count: number;
  expiresAt: Date;
}

const DUPLICATE_KEY = 11000;

/**
 * Atomically adds one to the counter's current window, or starts a new
 * window at 1 when there is none or it has expired (even if the TTL monitor
 * has not deleted it yet). Returns the count after the increment.
 */
export const increment = async (
  key: string,
  windowMs: number,
  now: Date = new Date(),
  group?: string
): Promise<Count> => {
  const live = { $gt: ["$expiresAt", now] };
  const update = [
    {
      $set: {
        count: { $cond: [live, { $add: ["$count", 1] }, 1] },
        expiresAt: {
          $cond: [live, "$expiresAt", new Date(now.getTime() + windowMs)],
        },
        // Counters that can be cleared together (see clearFailedLoginsOf).
        ...(group !== undefined && { group }),
      },
    },
  ];
  for (let attempt = 0; ; attempt += 1) {
    try {
      // The raw driver: Mongoose 9 refuses update pipelines by default.
      const counter = await RateLimit.collection.findOneAndUpdate(
        { _id: key as never },
        update,
        { upsert: true, returnDocument: "after" }
      );
      if (!counter) throw new Error("rate limit counter was not written");
      return {
        key,
        count: counter.count as number,
        expiresAt: counter.expiresAt as Date,
      };
    } catch (error) {
      // Two first attempts at the same moment: one upsert loses on _id and
      // retries as an update of the counter the other one created.
      if ((error as { code?: number }).code === DUPLICATE_KEY && attempt < 3)
        continue;
      throw error;
    }
  }
};

/** Gives back one count of the window `count` was taken in (not a newer one). */
export const giveBack = async ({ key, expiresAt }: Count) => {
  await RateLimit.collection.updateOne(
    { _id: key as never, expiresAt, count: { $gt: 0 } },
    { $inc: { count: -1 } }
  );
};

export const resetCounter = async (key: string) => {
  await RateLimit.collection.deleteOne({ _id: key as never });
};

/** The counter's count in its current window (0 when none). For tests and diagnostics. */
export const currentCount = async (key: string, now: Date = new Date()) => {
  const counter = await RateLimit.collection.findOne({
    _id: key as never,
    expiresAt: { $gt: now },
  });
  return (counter?.count as number | undefined) ?? 0;
};

export const retryAfterSeconds = (expiresAt: Date, now: Date = new Date()) =>
  Math.max(1, Math.ceil((expiresAt.getTime() - now.getTime()) / 1000));

export const tooManyAttemptsMessage = (seconds: number) => {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
};

export type Refusal = { allowed: false; retryAfterSeconds: number };

/**
 * Counts one attempt on every limit, in order. If one goes over its limit,
 * the counts this call took are given back and the attempt is refused with
 * the time until that window ends.
 */
const take = async (
  entries: { limit: Limit; key: string; group?: string }[],
  now: Date
): Promise<{ allowed: true; counts: Count[] } | Refusal> => {
  const counts: Count[] = [];
  for (const { limit, key, group } of entries) {
    const count = await increment(key, limit.windowMs, now, group);
    counts.push(count);
    if (count.count > limit.max) {
      await Promise.all(counts.map(giveBack));
      return {
        allowed: false,
        retryAfterSeconds: retryAfterSeconds(count.expiresAt, now),
      };
    }
  }
  return { allowed: true, counts };
};

/**
 * The group of every email + address login counter of `email`, whatever the
 * network address: SHA-256 of a fixed name and the lower-cased email (no
 * raw email is stored).
 */
export const failedLoginsGroup = (email: string) =>
  counterKey({ name: "login:email" }, normaliseEmail(email));

/**
 * Deletes every failed-login count of `email` (its email + address counters,
 * from any network address), after the account's password was reset: the
 * owner signs in with the new password at once. The per-address counters
 * are left as they are. Counters written before the group existed are not
 * found; they end with their window (15 minutes by default).
 */
export const clearFailedLoginsOf = async (email: string) => {
  await RateLimit.collection.deleteMany({ group: failedLoginsGroup(email) });
};

export type LoginOutcome = "succeeded" | "failed" | "cancelled";

export interface LoginAttempt {
  allowed: true;
  /** Call once with how the login ended. */
  settle: (outcome: LoginOutcome) => Promise<void>;
}

/**
 * Counts a login attempt for `email` from `address` before any password is
 * checked. Refused: nothing else may run. Allowed: call `settle` afterwards.
 */
export const beginLoginAttempt = async (
  address: string,
  email: string,
  { env = process.env, now = new Date() }: { env?: NodeJS.ProcessEnv; now?: Date } = {}
): Promise<LoginAttempt | Refusal> => {
  const limits = loginLimits(env);
  const emailKey = counterKey(limits.perEmail, normaliseEmail(email), address);
  const result = await take(
    [
      { limit: limits.perEmail, key: emailKey, group: failedLoginsGroup(email) },
      { limit: limits.perAddress, key: counterKey(limits.perAddress, address) },
    ],
    now
  );
  if (!result.allowed) return result;
  const [emailCount, addressCount] = result.counts;
  return {
    allowed: true,
    settle: async (outcome) => {
      if (outcome === "failed") return;
      if (outcome === "succeeded") await resetCounter(emailKey);
      else await giveBack(emailCount);
      await giveBack(addressCount);
    },
  };
};

/** Counts a sign-up attempt from `address`; it stays counted whatever happens next. */
export const beginSignUpAttempt = async (
  address: string,
  { env = process.env, now = new Date() }: { env?: NodeJS.ProcessEnv; now?: Date } = {}
): Promise<{ allowed: true } | Refusal> => {
  const limit = signUpLimit(env);
  const result = await take([{ limit, key: counterKey(limit, address) }], now);
  return result.allowed ? { allowed: true } : result;
};

export interface RefreshAttempt {
  allowed: true;
  /** Call once with how the refresh ended ("succeeded" gives the count back). */
  settle: (outcome: LoginOutcome) => Promise<void>;
}

/**
 * Counts a refresh attempt from `address` before the token is looked at.
 * Refused: nothing else may run. Allowed: call `settle` afterwards; only a
 * failed refresh keeps its count.
 */
export const beginRefreshAttempt = async (
  address: string,
  { env = process.env, now = new Date() }: { env?: NodeJS.ProcessEnv; now?: Date } = {}
): Promise<RefreshAttempt | Refusal> => {
  const limit = refreshLimit(env);
  const result = await take([{ limit, key: counterKey(limit, address) }], now);
  if (!result.allowed) return result;
  const [count] = result.counts;
  return {
    allowed: true,
    settle: async (outcome) => {
      if (outcome !== "failed") await giveBack(count);
    },
  };
};

/**
 * Counts the use of a confirmation link from `address` before the token is
 * looked at. Refused: nothing else may run. Allowed: call `settle`
 * afterwards; only a link that confirmed nothing keeps its count, so
 * guessing tokens is slowed down and ordinary use never is.
 */
export const beginEmailConfirmAttempt = async (
  address: string,
  { env = process.env, now = new Date() }: { env?: NodeJS.ProcessEnv; now?: Date } = {}
): Promise<RefreshAttempt | Refusal> => {
  const limit = emailConfirmLimit(env);
  const result = await take([{ limit, key: counterKey(limit, address) }], now);
  if (!result.allowed) return result;
  const [count] = result.counts;
  return {
    allowed: true,
    settle: async (outcome) => {
      if (outcome !== "failed") await giveBack(count);
    },
  };
};

/**
 * Counts a request that may send an email link (send again, a change of
 * address) for the account `userId` from `address`. Kept whatever happens
 * next, also when nothing was sent, so the answer never tells which.
 */
export const beginEmailLinkRequest = async (
  address: string,
  userId: string,
  { env = process.env, now = new Date() }: { env?: NodeJS.ProcessEnv; now?: Date } = {}
): Promise<{ allowed: true } | Refusal> => {
  const limits = emailLinkLimits(env);
  const result = await take(
    [
      { limit: limits.perAccount, key: counterKey(limits.perAccount, userId) },
      { limit: limits.perAddress, key: counterKey(limits.perAddress, address) },
    ],
    now
  );
  return result.allowed ? { allowed: true } : result;
};

/**
 * Counts a request for a password reset link for `email` from `address`,
 * before anything is looked up, so it counts the same whether an account
 * uses the email or not. Kept whatever happens next.
 *
 * Two answers, because they mean different things:
 * - `addressAllowed: false` (the caller's network address asked too often,
 *   for any emails): the request is refused with a 429. It says nothing
 *   about any email: every email gets it alike from that address.
 * - `emailAllowed: false` (this email was asked for too often, from
 *   anywhere): nothing is sent, but the caller gets the same 202 as
 *   always. A 429 here would tell anyone that someone asked for this
 *   email lately, and when the victim's next link becomes possible.
 * The email's count is taken only when the address is allowed, and the
 * email is counted lower-cased, so its case does not open a new window.
 */
export const beginPasswordForgotRequest = async (
  address: string,
  email: string,
  { env = process.env, now = new Date() }: { env?: NodeJS.ProcessEnv; now?: Date } = {}
): Promise<Refusal | { allowed: true; emailAllowed: boolean }> => {
  const limits = passwordForgotLimits(env);
  const byAddress = await take(
    [{ limit: limits.perAddress, key: counterKey(limits.perAddress, address) }],
    now
  );
  if (!byAddress.allowed) return byAddress;
  const byEmail = await take(
    [{ limit: limits.perEmail, key: counterKey(limits.perEmail, normaliseEmail(email)) }],
    now
  );
  return { allowed: true, emailAllowed: byEmail.allowed };
};

/**
 * Counts the use of a password reset link from `address` before the token
 * is looked at. Refused: nothing else may run. Allowed: call `settle`
 * afterwards; only a link that reset nothing keeps its count.
 */
export const beginPasswordResetAttempt = async (
  address: string,
  { env = process.env, now = new Date() }: { env?: NodeJS.ProcessEnv; now?: Date } = {}
): Promise<RefreshAttempt | Refusal> => {
  const limit = passwordResetLimit(env);
  const result = await take([{ limit, key: counterKey(limit, address) }], now);
  if (!result.allowed) return result;
  const [count] = result.counts;
  return {
    allowed: true,
    settle: async (outcome) => {
      if (outcome !== "failed") await giveBack(count);
    },
  };
};
