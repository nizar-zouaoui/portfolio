/**
 * The outbox: one document per queued email, from queueing to its end
 * (sent, failed for good, or skipped). The worker (src/worker) claims and
 * sends them; see the README for the life of an email.
 */
import { EMAIL_STATUS } from "@nizar-repo/notifications-sdk/contract";
import { InferSchemaType, model, Schema, Types } from "mongoose";

export { EMAIL_STATUS };

/** A completed email's record is deleted this long after `completedAt` (A34). */
export const COMPLETED_RECORD_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

/** The longest `lastError` kept. It is a short code, never a server's reply. */
export const LAST_ERROR_MAX_LENGTH = 200;

const emailSchema = new Schema(
  {
    template: { type: String, required: true },
    /** The account the email goes to; its address is read at send time. */
    userId: { type: String, required: true },
    /**
     * The template's data, checked against its schema when queued. Removed
     * (unset) as soon as the email is sent, failed for good or skipped: it
     * may hold a one-time link.
     */
    data: { type: Schema.Types.Mixed, required: false },
    /** The caller's key: the same key from the same service never makes a second email. */
    idempotencyKey: { type: String, required: true },
    /** The service whose token queued it (auth, medical-histories, practices). */
    requestedBy: { type: String, required: true },
    status: {
      type: String,
      enum: Object.values(EMAIL_STATUS),
      required: true,
      default: EMAIL_STATUS.QUEUED,
    },
    /** Send attempts started so far (counted when an attempt claims the email). */
    attempts: { type: Number, required: true, default: 0 },
    /** When the email may be tried (again). */
    nextAttemptAt: { type: Date, required: true, default: () => new Date() },
    /** An email not sent by then is skipped, never sent late. */
    notAfter: { type: Date, required: false },
    /** The worker holding the claim, and until when (the lease). */
    leaseOwner: { type: String, required: false },
    leaseUntil: { type: Date, required: false },
    /** Why the last attempt failed or the email was skipped: a short code, no secret. */
    lastError: { type: String, required: false, maxlength: LAST_ERROR_MAX_LENGTH },
    sentAt: { type: Date, required: false },
    /** The Message-ID of the sent email. */
    messageId: { type: String, required: false },
    /** When it reached sent, failed or skipped; the TTL index counts from here. */
    completedAt: { type: Date, required: false },
  },
  { timestamps: true, minimize: false }
);

// The same idempotency key from the same service never makes a second email;
// keys are scoped to the service, so no service can suppress or collide with
// another's email.
emailSchema.index(
  { requestedBy: 1, idempotencyKey: 1 },
  { unique: true, name: "one_email_per_service_and_idempotency_key" }
);
// The worker's claim: due emails, oldest first.
emailSchema.index({ status: 1, nextAttemptAt: 1 }, { name: "due_emails" });
// Completed emails are deleted 30 days after completedAt (MongoDB's TTL
// monitor; only documents whose completedAt is a date expire).
emailSchema.index(
  { completedAt: 1 },
  { expireAfterSeconds: COMPLETED_RECORD_LIFETIME_SECONDS, name: "completed_emails_expire" }
);

export type EmailDocument = InferSchemaType<typeof emailSchema> & { _id: Types.ObjectId };

const Emails = model("Email", emailSchema);

export default Emails;
