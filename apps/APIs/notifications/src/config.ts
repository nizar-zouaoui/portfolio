/**
 * The notifications API's settings, read once from the environment at
 * start-up (src/start.ts). The SMTP settings live in this service only.
 *
 * Outside production every value has a default: mail goes to the local mail
 * catcher (Mailpit, dev-env/docker-compose.yml) on 127.0.0.1:1025, without
 * credentials or TLS. With NODE_ENV=production the service refuses to start
 * unless the SMTP host, the From address and both credentials are set and
 * TLS is on (`SMTP_TLS=starttls` or `tls`).
 */

import { APP_NAME } from "@nizar-repo/shared-types/brand";
import { hasControlCharacters } from "templates/safeText";

/** How the connection to the SMTP server is protected. */
export const SMTP_TLS_MODES = ["off", "starttls", "tls"] as const;
export type SmtpTlsMode = (typeof SMTP_TLS_MODES)[number];

export type SmtpConfig = {
  host: string;
  port: number;
  /** Absent: no authentication (the local mail catcher). */
  auth?: { user: string; pass: string };
  /**
   * off: plain SMTP, STARTTLS ignored (the local mail catcher only);
   * starttls: STARTTLS is required, the send fails without it;
   * tls: TLS from the first byte (usually port 465).
   */
  tls: SmtpTlsMode;
  /** The From address, `Name <address>` or a bare address. */
  from: string;
  connectionTimeoutMs: number;
  greetingTimeoutMs: number;
  socketTimeoutMs: number;
};

export type WorkerConfig = {
  /** How often the worker looks for due emails when nothing kicked it. */
  pollIntervalMs: number;
  /** Attempts before an email is given up as failed. */
  maxAttempts: number;
  /** Delay before the second attempt; doubled for each further one. */
  retryBaseDelayMs: number;
  /** The longest delay between two attempts. */
  retryMaxDelayMs: number;
  /**
   * How long a claim holds an email. Longer than one send can take (the
   * SMTP timeouts and the auth API's), so a live worker never loses its
   * claim; a worker that died leaves the email to another one after it.
   */
  leaseMs: number;
};

export type NotificationsConfig = {
  isProduction: boolean;
  /** The site's address, the base of every link in an email (BASE_URL). */
  linksBaseUrl: string;
  smtp: SmtpConfig;
  worker: WorkerConfig;
};

export const DEFAULTS = {
  SMTP_HOST: "127.0.0.1",
  SMTP_PORT: 1025,
  SMTP_TLS: "off" as SmtpTlsMode,
  SMTP_FROM: `${APP_NAME} <no-reply@dentini.localhost>`,
  SMTP_CONNECTION_TIMEOUT_MS: 10_000,
  SMTP_GREETING_TIMEOUT_MS: 10_000,
  SMTP_SOCKET_TIMEOUT_MS: 30_000,
  BASE_URL: "https://localhost:3000/",
  EMAIL_POLL_INTERVAL_MS: 15_000,
  EMAIL_MAX_ATTEMPTS: 6,
  EMAIL_RETRY_BASE_DELAY_MS: 30_000,
  EMAIL_RETRY_MAX_DELAY_MS: 30 * 60_000,
  EMAIL_LEASE_MS: 2 * 60_000,
} as const;

type Env = Record<string, string | undefined>;

/** An unset or blank variable is absent. */
const read = (env: Env, name: string) => {
  const value = env[name]?.trim();
  return value ? value : undefined;
};

const integer = (env: Env, name: string, fallback: number, min: number, max: number) => {
  const raw = read(env, name);
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max)
    throw new Error(`${name} must be a whole number from ${min} to ${max}`);
  return value;
};

const tlsMode = (env: Env, isProduction: boolean): SmtpTlsMode => {
  const raw = read(env, "SMTP_TLS")?.toLowerCase();
  if (raw === undefined) return isProduction ? "starttls" : DEFAULTS.SMTP_TLS;
  if (!(SMTP_TLS_MODES as readonly string[]).includes(raw))
    throw new Error(`SMTP_TLS must be one of ${SMTP_TLS_MODES.join(", ")}`);
  return raw as SmtpTlsMode;
};

const absoluteUrl = (name: string, value: string) => {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} must be an absolute http(s) URL`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error(`${name} must be an absolute http(s) URL`);
  return url.href.endsWith("/") ? url.href : `${url.href}/`;
};

/**
 * The service's settings from `env`. Throws, naming every problem, when a
 * value is malformed or, in production, when a required one is missing.
 * Never includes a value in its messages.
 */
export const loadConfig = (env: Env = process.env): NotificationsConfig => {
  const isProduction = env.NODE_ENV === "production";

  if (isProduction) {
    const missing = ["SMTP_HOST", "SMTP_FROM", "SMTP_USER", "SMTP_PASSWORD", "BASE_URL"].filter(
      (name) => read(env, name) === undefined
    );
    const problems = missing.map((name) => `${name} is not set`);
    if (read(env, "SMTP_TLS")?.toLowerCase() === "off")
      problems.push("SMTP_TLS=off is not allowed: TLS is required in production");
    // The links carry one-time tokens (in the fragment): never over plain http.
    const baseUrl = read(env, "BASE_URL");
    if (baseUrl !== undefined && /^http:/i.test(baseUrl))
      problems.push("BASE_URL must be an https: address in production");
    if (problems.length > 0)
      throw new Error(
        `The notifications API does not start in production with incomplete mail settings: ${problems.join("; ")}`
      );
  }

  const user = read(env, "SMTP_USER");
  const pass = read(env, "SMTP_PASSWORD");
  if ((user === undefined) !== (pass === undefined))
    throw new Error("SMTP_USER and SMTP_PASSWORD are set together or not at all");

  const tls = tlsMode(env, isProduction);
  const from = read(env, "SMTP_FROM") ?? DEFAULTS.SMTP_FROM;
  // The From value goes into a header as it is: one line only.
  if (hasControlCharacters(from)) throw new Error("SMTP_FROM must be a single line");

  const retryBaseDelayMs = integer(env, "EMAIL_RETRY_BASE_DELAY_MS", DEFAULTS.EMAIL_RETRY_BASE_DELAY_MS, 10, 86_400_000);
  const retryMaxDelayMs = integer(env, "EMAIL_RETRY_MAX_DELAY_MS", DEFAULTS.EMAIL_RETRY_MAX_DELAY_MS, 10, 86_400_000);
  if (retryMaxDelayMs < retryBaseDelayMs)
    throw new Error("EMAIL_RETRY_MAX_DELAY_MS must not be below EMAIL_RETRY_BASE_DELAY_MS");

  return {
    isProduction,
    linksBaseUrl: absoluteUrl("BASE_URL", read(env, "BASE_URL") ?? DEFAULTS.BASE_URL),
    smtp: {
      host: read(env, "SMTP_HOST") ?? DEFAULTS.SMTP_HOST,
      port: integer(env, "SMTP_PORT", tls === "tls" ? 465 : DEFAULTS.SMTP_PORT, 1, 65_535),
      ...(user !== undefined && pass !== undefined ? { auth: { user, pass } } : {}),
      tls,
      from,
      connectionTimeoutMs: DEFAULTS.SMTP_CONNECTION_TIMEOUT_MS,
      greetingTimeoutMs: DEFAULTS.SMTP_GREETING_TIMEOUT_MS,
      socketTimeoutMs: DEFAULTS.SMTP_SOCKET_TIMEOUT_MS,
    },
    worker: {
      pollIntervalMs: integer(env, "EMAIL_POLL_INTERVAL_MS", DEFAULTS.EMAIL_POLL_INTERVAL_MS, 10, 3_600_000),
      maxAttempts: integer(env, "EMAIL_MAX_ATTEMPTS", DEFAULTS.EMAIL_MAX_ATTEMPTS, 1, 20),
      retryBaseDelayMs,
      retryMaxDelayMs,
      leaseMs: integer(env, "EMAIL_LEASE_MS", DEFAULTS.EMAIL_LEASE_MS, 10, 3_600_000),
    },
  };
};
