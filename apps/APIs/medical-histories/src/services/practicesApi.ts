/**
 * The names a booking email shows, read from the practices API
 * (GET /practices/:id/email-details, a service route for this API only):
 * the practice's name and the display name of the appointment's doctor in
 * that practice. Asked by the booking emails job only, with the
 * appointment's own `practiceId` and `doctorId`; never anything from a
 * request or from the patient.
 *
 * Names are optional in an email: when the practices API cannot be reached,
 * answers anything else, or has no name, the answer is "no names" and the
 * email goes without them. A lookup never throws.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { createServiceToken } from "@nizar-repo/route-protection";

import { requestJson } from "helpers/httpJson";
import logger from "helpers/logger";

import { SERVICE_NAME } from "./authApi";

/** Short: a booking email never waits long for a name. */
export const PRACTICES_API_TIMEOUT_MS = 3_000;
/** How long the names of one practice and doctor are kept in memory. */
export const NAMES_CACHE_MS = 60_000;
/** The longest name an email shows (longer ones are cut, at whole characters). */
export const NAME_MAX_LENGTH = 120;

const isProduction = () => process.env.NODE_ENV === "production";

/**
 * Where the practices API is, chosen exactly as for the auth API
 * (services/authApi.ts): outside production through the gateway on
 * https://localhost:3000 (its dev certificate is not checked), in production
 * the practices service on the internal network.
 */
export const practicesApiBaseUrl = () =>
  isProduction() ? "http://practices:3000/api/v1/practices" : "https://localhost:3000/api/v1/practices";

export type EmailNames = { practiceName?: string; doctorName?: string };

/**
 * A name fit for an email: text, its runs of white space made one space,
 * trimmed, cut to NAME_MAX_LENGTH characters; none when it holds a control
 * character or is empty.
 */
export const cleanName = (value: unknown): string | undefined => {
  if (typeof value !== "string") return undefined;
  // eslint-disable-next-line no-control-regex -- control characters are exactly what is refused
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029]/.test(value)) return undefined;
  const text = [...value.replace(/\s+/g, " ").trim()].slice(0, NAME_MAX_LENGTH).join("").trim();
  return text || undefined;
};

/** Asks the practices API once; never throws (no names on any doubt). */
export const fetchEmailNames = async (practiceId: string, doctorId?: string): Promise<EmailNames> => {
  const token = createServiceToken(SERVICE_NAME, [
    { accessPrivilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.PRACTICE_EMAIL_DETAILS },
  ]);
  const query = doctorId ? `?doctorId=${encodeURIComponent(doctorId)}` : "";
  try {
    const response = await requestJson(
      `${practicesApiBaseUrl()}/practices/${encodeURIComponent(practiceId)}/email-details${query}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        timeoutMs: PRACTICES_API_TIMEOUT_MS,
        rejectUnauthorized: isProduction(),
      }
    );
    if (response.status !== 200) {
      logger.warn(`The names for a booking email could not be read: the practices API answered ${response.status}`);
      return {};
    }
    const body = (response.body ?? {}) as { practiceName?: unknown; doctorName?: unknown };
    const practiceName = cleanName(body.practiceName);
    const doctorName = cleanName(body.doctorName);
    return { ...(practiceName && { practiceName }), ...(doctorName && { doctorName }) };
  } catch (error) {
    logger.warn(
      `The names for a booking email could not be read: ${(error as { code?: string }).code ?? "no answer"}`
    );
    return {};
  }
};

/**
 * `fetchEmailNames` with a cache per practice and doctor: one pass over many
 * appointments of a practice asks once. Each entry is keyed by both ids, so
 * the names of one practice are never given for another. Failed lookups are
 * kept too (as "no names") for the same time, so a practices API that is
 * down costs one timeout per practice and minute, not one per email.
 */
export const cachedEmailNames = (
  fetchNames: typeof fetchEmailNames = fetchEmailNames,
  { ttlMs = NAMES_CACHE_MS, now = () => Date.now() }: { ttlMs?: number; now?: () => number } = {}
) => {
  const cache = new Map<string, { at: number; names: Promise<EmailNames> }>();
  return (practiceId: string, doctorId?: string): Promise<EmailNames> => {
    const key = `${practiceId}|${doctorId ?? ""}`;
    const hit = cache.get(key);
    if (hit && now() - hit.at < ttlMs) return hit.names;
    for (const [entry, value] of cache) if (now() - value.at >= ttlMs) cache.delete(entry);
    const names = fetchNames(practiceId, doctorId).catch(() => ({}));
    cache.set(key, { at: now(), names });
    return names;
  };
};
