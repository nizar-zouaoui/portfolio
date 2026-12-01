/**
 * The in-process worker that sends queued emails.
 *
 * Claim: one atomic findOneAndUpdate takes a due email (queued and due, or
 * "sending" whose lease has run out because its worker died) and marks it
 * "sending" under this worker's id until now + leaseMs, counting the
 * attempt. Two workers (two instances of the API) never hold the same email
 * at the same time. Every later write is conditional on still holding the
 * claim.
 *
 * Attempt: skip when `notAfter` has passed; read the recipient from the
 * auth API (an account that no longer exists: skipped); build the email
 * from its template; send. A failure is retried after a growing delay
 * (retryBaseDelayMs, doubled each time, at most retryMaxDelayMs) until
 * maxAttempts, then the email has failed. A permanent SMTP rejection (5xx)
 * fails at once. Sent, failed and skipped emails lose their data.
 *
 * Loop: runs when kicked (an email was queued) and otherwise every
 * pollIntervalMs. `stop()` lets the current attempt finish, then stops.
 */
import type { UserContact } from "@nizar-repo/auth-types";
import { EMAIL_STATUS,EmailStatus } from "@nizar-repo/notifications-sdk/contract";
import type { WorkerConfig } from "config";
import Emails, { EmailDocument, LAST_ERROR_MAX_LENGTH } from "models/emails";
import { randomUUID } from "node:crypto";
import { AuthApiError } from "services/authApi";
import type { Mailer, Recipient } from "services/mailer";
import {
  findTemplate,
  RecipientPolicy,
  recipientPolicyOf,
  RenderContext,
  TemplateData,
} from "templates/registry";
import { renderEmail } from "templates/render";
import { hasControlCharacters, headerText } from "templates/safeText";

/** The longest display name an email is addressed with (longer ones are cut). */
export const RECIPIENT_NAME_MAX_LENGTH = 100;

/** At most this many emails per run, so a long queue never starves the event loop. */
const MAX_EMAILS_PER_RUN = 100;

export type EmailWorkerDependencies = {
  config: WorkerConfig;
  mailer: Mailer;
  /** The recipient's contact details; null when the account does not exist. */
  getContact: (userId: string) => Promise<UserContact | null>;
  renderContext: RenderContext;
  onError?: (error: unknown) => void;
  /** Identifies this worker's claims; random by default. */
  workerId?: string;
};

export type EmailWorker = {
  readonly id: string;
  /** Starts the loop: a run now, then one every pollIntervalMs. */
  start: () => void;
  /** Runs as soon as possible (when started); an email was just queued. */
  kick: () => void;
  /** Stops the loop; resolves once the current run has finished. */
  stop: () => Promise<void>;
  /** Sends every due email once (claiming each); resolves with how many were handled. */
  runOnce: () => Promise<number>;
};

/** The delay before the attempt after `attempts` failed ones. */
export const retryDelayMs = (config: WorkerConfig, attempts: number) =>
  Math.min(config.retryBaseDelayMs * 2 ** Math.max(0, attempts - 1), config.retryMaxDelayMs);

/** A plausible single address: no spaces, no control characters, one @. */
const isUsableAddress = (address: string) =>
  address.length <= 254 && !hasControlCharacters(address) && /^[^\s@]+@[^\s@]+$/.test(address);

/** The recipient as nodemailer gets it: an object, the name made one line. */
export const recipientOf = (contact: UserContact): Recipient | undefined => {
  const address = contact.email.trim();
  if (!isUsableAddress(address)) return undefined;
  const name = headerText(contact.fullName || contact.username, RECIPIENT_NAME_MAX_LENGTH);
  return { name, address };
};

/** Why an email was skipped by its template's recipient policy (its `lastError`). */
export const SKIP_CODES = {
  ADDRESS_NOT_CONFIRMED: "ADDRESS_NOT_CONFIRMED",
  NO_PENDING_ADDRESS: "NO_PENDING_ADDRESS",
} as const;

/**
 * The address an email of a template with `policy` goes to, from the
 * contact the auth API answered at send time; or why it must be skipped.
 * Only an explicit `emailConfirmed: true` counts as confirmed.
 */
export const addressFor = (
  policy: RecipientPolicy,
  contact: UserContact
): { ok: true; email: string } | { ok: false; code: string } => {
  if (policy === "any") return { ok: true, email: contact.email };
  if (policy === "pending")
    return typeof contact.pendingEmail === "string" && contact.pendingEmail
      ? { ok: true, email: contact.pendingEmail }
      : { ok: false, code: SKIP_CODES.NO_PENDING_ADDRESS };
  return contact.emailConfirmed === true
    ? { ok: true, email: contact.email }
    : { ok: false, code: SKIP_CODES.ADDRESS_NOT_CONFIRMED };
};

type ErrorLike = {
  code?: unknown;
  originalCode?: unknown;
  responseCode?: unknown;
  permanent?: unknown;
};

/**
 * A short code for `lastError`: the error's code and SMTP reply code, never
 * its message or the server's reply (which may repeat an address or more).
 */
export const errorCode = (stage: "SMTP" | "AUTH_API", error: unknown): string => {
  const parts: string[] = [stage];
  if (error instanceof AuthApiError) parts.push(String(error.status));
  const { code, originalCode, responseCode } = (error ?? {}) as ErrorLike;
  if (typeof code === "string") parts.push(code);
  if (typeof originalCode === "string" && originalCode !== code) parts.push(originalCode);
  if (typeof responseCode === "number") parts.push(String(responseCode));
  if (parts.length === 1) parts.push("ERROR");
  return parts
    .join(" ")
    .replace(/[^A-Za-z0-9_. -]/g, "")
    .slice(0, LAST_ERROR_MAX_LENGTH);
};

export const createEmailWorker = ({
  config,
  mailer,
  getContact,
  renderContext,
  onError = () => undefined,
  workerId = randomUUID(),
}: EmailWorkerDependencies): EmailWorker => {
  let running = false;
  // Set by stop(): a run in progress finishes its current email and claims no other.
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  let active: Promise<unknown> | undefined;
  let runAgain = false;

  const claim = async (): Promise<EmailDocument | null> => {
    const now = new Date();
    return Emails.findOneAndUpdate(
      {
        $or: [
          { status: EMAIL_STATUS.QUEUED, nextAttemptAt: { $lte: now } },
          { status: EMAIL_STATUS.SENDING, leaseUntil: { $lte: now } },
        ],
      },
      {
        $set: {
          status: EMAIL_STATUS.SENDING,
          leaseOwner: workerId,
          leaseUntil: new Date(now.getTime() + config.leaseMs),
        },
        $inc: { attempts: 1 },
      },
      { sort: { nextAttemptAt: 1 }, returnDocument: "after" }
    ).lean<EmailDocument>();
  };

  /** While this worker holds the claim: the email ends, and loses its data. */
  const complete = (
    email: EmailDocument,
    status: Exclude<EmailStatus, "queued" | "sending">,
    fields: { lastError?: string; sentAt?: Date; messageId?: string } = {}
  ) =>
    Emails.updateOne(
      { _id: email._id, leaseOwner: workerId },
      {
        $set: { status, completedAt: new Date(), ...fields },
        $unset: { data: 1, leaseOwner: 1, leaseUntil: 1 },
      }
    );

  /** While this worker holds the claim: try again later, or give up. */
  const retryOrFail = (email: EmailDocument, lastError: string) => {
    if (email.attempts >= config.maxAttempts)
      return complete(email, EMAIL_STATUS.FAILED, { lastError });
    return Emails.updateOne(
      { _id: email._id, leaseOwner: workerId },
      {
        $set: {
          status: EMAIL_STATUS.QUEUED,
          nextAttemptAt: new Date(Date.now() + retryDelayMs(config, email.attempts)),
          lastError,
        },
        $unset: { leaseOwner: 1, leaseUntil: 1 },
      }
    );
  };

  const isPastDeadline = (email: EmailDocument) =>
    !!email.notAfter && email.notAfter.getTime() <= Date.now();

  const attempt = async (email: EmailDocument) => {
    // A claim taken over from a worker that died during its last attempt.
    if (email.attempts > config.maxAttempts)
      return complete(email, EMAIL_STATUS.FAILED, { lastError: email.lastError ?? "TOO_MANY_ATTEMPTS" });
    if (isPastDeadline(email))
      return complete(email, EMAIL_STATUS.SKIPPED, { lastError: "NOT_AFTER_PASSED" });

    const template = findTemplate(email.template);
    if (!template) return complete(email, EMAIL_STATUS.FAILED, { lastError: "UNKNOWN_TEMPLATE" });

    let contact: UserContact | null;
    try {
      contact = await getContact(email.userId);
    } catch (error) {
      return retryOrFail(email, errorCode("AUTH_API", error));
    }
    if (!contact) return complete(email, EMAIL_STATUS.SKIPPED, { lastError: "USER_NOT_FOUND" });
    // Who may be mailed (C57): the template's recipient policy picks the
    // address, or skips the email (templates/registry).
    const address = addressFor(recipientPolicyOf(template), contact);
    if (!address.ok) return complete(email, EMAIL_STATUS.SKIPPED, { lastError: address.code });
    const to = recipientOf({ ...contact, email: address.email });
    if (!to) return complete(email, EMAIL_STATUS.FAILED, { lastError: "UNUSABLE_ADDRESS" });

    let rendered;
    try {
      rendered = renderEmail(template, (email.data ?? {}) as TemplateData, renderContext);
    } catch (error) {
      onError(error);
      return complete(email, EMAIL_STATUS.FAILED, { lastError: "RENDER_FAILED" });
    }
    // The lookup may have taken a while: the deadline is checked again.
    if (isPastDeadline(email))
      return complete(email, EMAIL_STATUS.SKIPPED, { lastError: "NOT_AFTER_PASSED" });

    try {
      const { messageId } = await mailer.send({ to, ...rendered });
      return complete(email, EMAIL_STATUS.SENT, { sentAt: new Date(), messageId });
    } catch (error) {
      const lastError = errorCode("SMTP", error);
      if ((error as ErrorLike)?.permanent === true)
        return complete(email, EMAIL_STATUS.FAILED, { lastError });
      return retryOrFail(email, lastError);
    }
  };

  const runOnce = async () => {
    let handled = 0;
    while (!stopped && handled < MAX_EMAILS_PER_RUN) {
      const email = await claim();
      if (!email) break;
      handled += 1;
      try {
        await attempt(email);
      } catch (error) {
        // A database error mid-attempt: the lease runs out and the email is
        // claimed again later.
        onError(error);
      }
    }
    if (handled === MAX_EMAILS_PER_RUN) runAgain = true;
    return handled;
  };

  const schedule = (delayMs: number) => {
    clearTimeout(timer);
    timer = setTimeout(tick, delayMs);
  };

  function tick() {
    if (!running) return;
    if (active) {
      runAgain = true;
      return;
    }
    runAgain = false;
    active = runOnce()
      .catch(onError)
      .finally(() => {
        active = undefined;
        if (running) schedule(runAgain ? 0 : config.pollIntervalMs);
      });
  }

  return {
    id: workerId,
    start: () => {
      if (running) return;
      running = true;
      stopped = false;
      schedule(0);
    },
    kick: () => {
      if (!running) return;
      if (active) runAgain = true;
      else schedule(0);
    },
    stop: async () => {
      running = false;
      stopped = true;
      clearTimeout(timer);
      await active;
    },
    runOnce,
  };
};
