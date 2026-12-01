import { QueuedEmail } from "@nizar-repo/notifications-sdk/contract";
import Emails, { EmailDocument } from "models/emails";
import type { TemplateData } from "templates/registry";
import { kickActiveWorker } from "worker/active";

export type QueueEmailInput = {
  template: string;
  userId: string;
  data: TemplateData;
  idempotencyKey: string;
  notAfter?: Date;
  requestedBy: string;
};

const isDuplicateKey = (error: unknown) =>
  !!error && typeof error === "object" && (error as { code?: unknown }).code === 11000;

/** The answer of POST /emails: never the data. */
export const toQueuedEmail = (email: EmailDocument): QueuedEmail => ({
  id: email._id.toString(),
  template: email.template,
  status: email.status,
  idempotencyKey: email.idempotencyKey,
  createdAt: new Date(email.createdAt).toISOString(),
});

/**
 * Stores the email in the outbox and kicks the worker. The same idempotency
 * key from the same service never makes a second email: the unique index on
 * (requestedBy, idempotencyKey) refuses it, also for two requests at the
 * same moment, and that service's existing email is answered instead
 * (`created: false`), whatever the repeat asked for. Another service's key
 * never matches.
 */
export const queueEmail = async (
  input: QueueEmailInput
): Promise<{ email: QueuedEmail; created: boolean }> => {
  try {
    const email = await Emails.create({
      template: input.template,
      userId: input.userId,
      data: input.data,
      idempotencyKey: input.idempotencyKey,
      requestedBy: input.requestedBy,
      ...(input.notAfter && { notAfter: input.notAfter }),
    });
    kickActiveWorker();
    return { email: toQueuedEmail(email.toObject() as EmailDocument), created: true };
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const existing = await Emails.findOne({
      requestedBy: input.requestedBy,
      idempotencyKey: input.idempotencyKey,
    }).lean<EmailDocument>();
    if (!existing) throw error;
    return { email: toQueuedEmail(existing), created: false };
  }
};
