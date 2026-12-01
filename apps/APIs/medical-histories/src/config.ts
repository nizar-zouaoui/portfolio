/**
 * The settings of the booking emails (email step 4), read from the
 * environment. Every one has a default; a value that is set but not a whole
 * number in its range makes start-up fail (src/start.ts reads them before
 * anything else), naming the variable and never its value.
 */

export type BookingEmailsConfig = {
  /** The reminder goes out this many hours before the start (REMINDER_HOURS_BEFORE). */
  reminderHoursBefore: number;
  /** The periodic pass of the job, the safety net behind the kicks (BOOKING_EMAILS_POLL_INTERVAL_MS). */
  pollIntervalMs: number;
  /** The delay after a first failed queueing, doubled each time (BOOKING_EMAILS_RETRY_BASE_DELAY_MS). */
  retryBaseDelayMs: number;
  /** The longest delay between two attempts (BOOKING_EMAILS_RETRY_MAX_DELAY_MS). */
  retryMaxDelayMs: number;
  /** How long one job instance holds an appointment (BOOKING_EMAILS_LEASE_MS). */
  leaseMs: number;
};

type Setting = { variable: string; key: keyof BookingEmailsConfig; fallback: number; min: number; max: number };

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

export const BOOKING_EMAILS_SETTINGS: readonly Setting[] = [
  { variable: "REMINDER_HOURS_BEFORE", key: "reminderHoursBefore", fallback: 24, min: 1, max: 168 },
  { variable: "BOOKING_EMAILS_POLL_INTERVAL_MS", key: "pollIntervalMs", fallback: 60 * SECOND, min: 100, max: HOUR },
  { variable: "BOOKING_EMAILS_RETRY_BASE_DELAY_MS", key: "retryBaseDelayMs", fallback: MINUTE, min: 100, max: HOUR },
  { variable: "BOOKING_EMAILS_RETRY_MAX_DELAY_MS", key: "retryMaxDelayMs", fallback: HOUR, min: 100, max: 24 * HOUR },
  { variable: "BOOKING_EMAILS_LEASE_MS", key: "leaseMs", fallback: 2 * MINUTE, min: 10 * SECOND, max: HOUR },
];

/** Reads the settings; throws one error naming every invalid variable. */
export const loadBookingEmailsConfig = (env: NodeJS.ProcessEnv): BookingEmailsConfig => {
  const config = {} as BookingEmailsConfig;
  const invalid: string[] = [];
  for (const { variable, key, fallback, min, max } of BOOKING_EMAILS_SETTINGS) {
    const raw = env[variable]?.trim();
    if (!raw) {
      config[key] = fallback;
      continue;
    }
    const value = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      invalid.push(`${variable} (a whole number from ${min} to ${max})`);
      continue;
    }
    config[key] = value;
  }
  if (config.retryMaxDelayMs < config.retryBaseDelayMs)
    invalid.push("BOOKING_EMAILS_RETRY_MAX_DELAY_MS (not below BOOKING_EMAILS_RETRY_BASE_DELAY_MS)");
  if (invalid.length > 0) throw new Error(`Invalid booking email settings: ${invalid.join(", ")}`);
  return config;
};

let current: BookingEmailsConfig | undefined;

/**
 * The settings this process runs with: read once from the environment
 * (src/start.ts reads them first, so a bad value stops the start, never a
 * request). Tests may set their own with setBookingEmailsConfig.
 */
export const bookingEmailsConfig = (): BookingEmailsConfig =>
  (current ??= loadBookingEmailsConfig(process.env));

export const setBookingEmailsConfig = (config: BookingEmailsConfig | undefined) => {
  current = config;
};

/** The reminder window in milliseconds. */
export const reminderWindowMs = (config: BookingEmailsConfig = bookingEmailsConfig()) =>
  config.reminderHoursBefore * HOUR;
