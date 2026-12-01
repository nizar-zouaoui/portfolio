/**
 * The client other services use to queue an email:
 *
 *   import { queueEmail } from "@nizar-repo/notifications/client";
 *   await queueEmail("auth", {
 *     template: "...",
 *     to: { userId },
 *     data: { ... },
 *     idempotencyKey: `...:${userId}:...`,
 *   });
 *
 * It mints a 60-second service token for the calling service, with only
 * WRITE_ALL on EMAILS, right before the call, and gives up after
 * QUEUE_EMAIL_TIMEOUT_MS. Relative imports only (see helpers/httpJson.ts).
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { createServiceToken } from "@nizar-repo/route-protection";

import { notificationsApiBaseUrl } from "./baseUrl";
import type { EmailCallerService, QueuedEmail, QueueEmailBody } from "../contract";
import { messageOf, requestJson } from "../helpers/httpJson";

export type { EmailCallerService, QueuedEmail, QueueEmailBody } from "../contract";
export { notificationsApiBaseUrl };

/** How long a service waits for the notifications API before giving up. */
export const QUEUE_EMAIL_TIMEOUT_MS = 5_000;

/** The notifications API refused the email or could not be reached in time. */
export class QueueEmailError extends Error {
  constructor(
    readonly status: number | undefined,
    message: string,
    options?: { cause?: unknown }
  ) {
    super(message, options);
    this.name = "QueueEmailError";
  }
}

/**
 * Queues one email as `service`. Resolves with the queued email (also when
 * the idempotency key was used before: then it is the existing email and
 * nothing new is queued). Rejects with a QueueEmailError on any other
 * answer, a network error or a timeout; queueing again with the same
 * idempotency key is then always safe.
 */
export const queueEmail = async <Data extends Record<string, string | number | boolean>>(
  service: EmailCallerService,
  email: QueueEmailBody<Data>
): Promise<QueuedEmail> => {
  const token = createServiceToken(service, [
    { accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL, resource: RESOURCE.EMAILS },
  ]);
  let response;
  try {
    response = await requestJson(`${notificationsApiBaseUrl()}/emails`, {
      method: "POST",
      body: email,
      headers: { Authorization: `Bearer ${token}` },
      timeoutMs: QUEUE_EMAIL_TIMEOUT_MS,
    });
  } catch (error) {
    throw new QueueEmailError(undefined, "The notifications API could not be reached", {
      cause: error,
    });
  }
  if (response.status !== 200 && response.status !== 201)
    throw new QueueEmailError(
      response.status,
      `The notifications API answered ${response.status}: ${messageOf(response.body)}`
    );
  return response.body as QueuedEmail;
};
