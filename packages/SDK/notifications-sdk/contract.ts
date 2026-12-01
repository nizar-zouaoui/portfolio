/**
 * The notifications API's contract with the services that queue emails:
 * the route, its body and its answer, and the names those services' tokens
 * carry. The notifications API imports it from here (it never imports a
 * caller's code, and no caller imports the API's).
 */

/** The service names whose tokens may queue an email (createServiceToken). */
export const EMAIL_CALLER_SERVICES = ["auth", "medical-histories", "practices"] as const;
export type EmailCallerService = (typeof EMAIL_CALLER_SERVICES)[number];

export const EMAIL_STATUS = {
  QUEUED: "queued",
  SENDING: "sending",
  SENT: "sent",
  FAILED: "failed",
  SKIPPED: "skipped",
} as const;
export type EmailStatus = (typeof EMAIL_STATUS)[keyof typeof EMAIL_STATUS];

/**
 * Letters, digits and . _ : - only, 1 to 200 characters. A key is the
 * caller's own: the same key from two services makes two emails.
 */
export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{1,200}$/;

/** The values a template's data may hold. Nested objects are not allowed. */
export type TemplateValue = string | number | boolean;
export type TemplateData = Record<string, TemplateValue>;

/**
 * POST /emails. `data` is checked against the template's own schema; the
 * recipient's address is never sent: the notifications API reads it from
 * the auth API at send time. `notAfter` (an ISO 8601 date and time): an
 * email not sent by then is skipped, never sent late.
 */
export type QueueEmailBody<Data extends TemplateData = TemplateData> = {
  template: string;
  to: { userId: string };
  data: Data;
  idempotencyKey: string;
  notAfter?: string;
};

/**
 * The answer: 201 for a new email, 200 with the existing one when the same
 * service used the idempotency key before (nothing new is queued then).
 */
export type QueuedEmail = {
  id: string;
  template: string;
  status: EmailStatus;
  idempotencyKey: string;
  createdAt: string;
};

export type EmailRouteTypes = {
  "/emails": {
    POST: {
      body: QueueEmailBody;
      response: QueuedEmail;
    };
  };
};
