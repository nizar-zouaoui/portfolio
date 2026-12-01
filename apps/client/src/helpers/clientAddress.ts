/**
 * The browser's address, as the gateway saw it, for the auth API's rate
 * limits (server code only).
 *
 * Nginx sets `X-Forwarded-For: $proxy_add_x_forwarded_for` on its way to
 * this app: whatever the browser sent, then the address Nginx itself saw.
 * Only that last entry is written by someone we trust; everything before it
 * is the browser's own text. So the Next server forwards exactly that last
 * entry, alone, to the auth API, which trusts this one hop (TRUSTED_PROXIES)
 * and counts the address it is given.
 *
 * This holds as long as browsers reach this app only through the gateway:
 * in production the client container publishes no port; in development a
 * process that calls Next directly on port 3001 could choose its address,
 * as it could by calling an API on its own port (see the P29 report).
 */
import { isIP } from "node:net";
import "server-only";

/** The last X-Forwarded-For entry if it is an IP address, else undefined. */
export const forwardedClientAddress = (
  headers: { get(name: string): string | null } | undefined
): string | undefined => {
  const header = headers?.get("x-forwarded-for");
  if (!header) return undefined;
  const last = header.split(",").pop()?.trim() ?? "";
  // "::ffff:1.2.3.4" (IPv4 on a dual-stack socket) is an IP too.
  return isIP(last) ? last : undefined;
};
