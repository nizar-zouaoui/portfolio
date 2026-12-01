/**
 * Typed client for the notifications API, for the services that queue
 * emails (server code only; the API has no gateway route, so no browser
 * can reach it):
 *
 *   import { queueEmail } from "@nizar-repo/notifications-sdk";
 *   await queueEmail("auth", {
 *     template: "...",
 *     to: { userId },
 *     data: { ... },
 *     idempotencyKey: `confirm:${userId}:...`,
 *   });
 *
 * `queueEmail` mints a 60-second service token for the calling service, with
 * only WRITE_ALL on EMAILS, right before the call, and gives up after
 * QUEUE_EMAIL_TIMEOUT_MS.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { createServiceToken } from "@nizar-repo/route-protection";
import ApiSDK, { isApiError } from "@nizar-repo/server-sdk";
import ServerSDK from "@nizar-repo/server-sdk/sdk";

import { notificationsApiBaseUrl } from "./baseUrl";
import type { EmailCallerService, EmailRouteTypes, QueuedEmail, QueueEmailBody, TemplateData } from "./contract";

export * from "./contract";
export { notificationsApiBaseUrl };

/** How long a service waits for the notifications API before giving up. */
export const QUEUE_EMAIL_TIMEOUT_MS = 5_000;

/**
 * The notifications API's routes. The address is always the API itself
 * (notificationsApiBaseUrl), never the gateway the ApiSDK may point at.
 */
export class NotificationsSDK extends ServerSDK {
  /** POST /emails: 201 for a new email, 200 for the existing one of a repeated key. */
  async queueEmail({ body }: { body: EmailRouteTypes["/emails"]["POST"]["body"] }) {
    const response = await this.api.post<EmailRouteTypes["/emails"]["POST"]["response"]>(
      `${notificationsApiBaseUrl()}/emails`,
      body,
      { timeout: QUEUE_EMAIL_TIMEOUT_MS }
    );
    return response.data;
  }
}

/** The notifications API refused the email, or could not be reached in time. */
export class QueueEmailError extends Error {
  constructor(
    readonly status: number | undefined,
    message: string,
    options?: { cause?: unknown }
  ) {
    super(message);
    this.name = "QueueEmailError";
    // Set by hand: the package's CommonJS build targets ES2015, whose Error
    // constructor takes no options.
    if (options && "cause" in options)
      Object.defineProperty(this, "cause", { value: options.cause, configurable: true, writable: true });
  }
}

const messageOf = (data: unknown) =>
  data && typeof data === "object" && "message" in data
    ? String((data as { message: unknown }).message)
    : String(data);

/**
 * Queues one email as `service`. Resolves with the queued email (also when
 * the idempotency key was used before by the same service: then it is the
 * existing email and nothing new is queued). Rejects with a QueueEmailError
 * on any other answer, a network error or a timeout; queueing again with the
 * same idempotency key is then always safe.
 */
export const queueEmail = async <Data extends TemplateData>(
  service: EmailCallerService,
  body: QueueEmailBody<Data>
): Promise<QueuedEmail> => {
  const token = createServiceToken(service, [
    { accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL, resource: RESOURCE.EMAILS },
  ]);
  const sdk = new NotificationsSDK(new ApiSDK().setBearerToken(token));
  try {
    return await sdk.queueEmail({ body });
  } catch (error) {
    if (isApiError(error) && error.response)
      throw new QueueEmailError(
        error.response.status,
        `The notifications API answered ${error.response.status}: ${messageOf(error.response.data)}`,
        { cause: error }
      );
    throw new QueueEmailError(undefined, "The notifications API could not be reached", {
      cause: error,
    });
  }
};
