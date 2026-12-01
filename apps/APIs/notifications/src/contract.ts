/**
 * The notifications API's contract with the services that queue emails:
 * the route, its body and its answer, and the names those services' tokens
 * carry. No imports: src/client uses this file from other workspaces.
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

/** Letters, digits and . _ : - only, 1 to 200 characters. */
export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{1,200}$/;

/**
 * POST /emails. `data` is checked against the template's own schema; the
 * recipient's address is never sent: the notifications API reads it from
 * the auth API at send time. `notAfter` (an ISO 8601 date and time): an
 * email not sent by then is skipped, never sent late.
 */
export type QueueEmailBody<Data extends Record<string, string | number | boolean>> = {
  template: string;
  to: { userId: string };
  data: Data;
  idempotencyKey: string;
  notAfter?: string;
};

/**
 * The answer: 201 for a new email, 200 with the existing one when the
 * idempotency key was used before (nothing new is queued then).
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
      body: QueueEmailBody<Record<string, string | number | boolean>>;
      response: QueuedEmail;
    };
  };
};
