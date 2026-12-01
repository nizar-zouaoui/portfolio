/**
 * Shared helpers for the notifications API tests: a per-file test database,
 * service tokens, test templates, and the test mail catcher.
 *
 * The integration tests send real mail to the test Mailpit of
 * dev-env/docker-compose.test.yml (`pnpm test:db:up`): SMTP on
 * 127.0.0.1:1026, its HTTP API on 127.0.0.1:8026. Every test addresses its
 * mail to a recipient of its own (`uniqueRecipient`), reads only that
 * recipient's messages and deletes only those, so tests never see or remove
 * each other's mail.
 */
import type { UserContact } from "@nizar-repo/auth-types";
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { EMAIL_CALLER_SERVICES } from "@nizar-repo/notifications-sdk/contract";
import { createServiceToken } from "@nizar-repo/route-protection";
import { bearer, fakeObjectId } from "@nizar-repo/route-protection/testing";
import { connectTestDatabase, dropTestDatabase } from "@nizar-repo/test-utils";
import { DEFAULTS, SmtpConfig, WorkerConfig } from "config";
import Emails from "models/emails";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { createMailer } from "services/mailer";
import { EmailTemplate, registerTemplate } from "templates/registry";
import { renderContext } from "templates/render";
import { html } from "templates/safeText";
import { afterAll, afterEach, beforeAll } from "vitest";
import { createEmailWorker, EmailWorker, EmailWorkerDependencies } from "worker";

export { default as app } from "app";
export { default as request } from "supertest";
export { bearer, fakeObjectId };

export const BASE = "/api/v1/notifications";

export const useTestDatabase = () => {
  beforeAll(async () => {
    await connectTestDatabase(mongoose);
    await Emails.init();
  });
  afterAll(() => dropTestDatabase(mongoose));
};

export const unique = () => randomUUID().replace(/-/g, "").slice(0, 12);

/** The token a service mints to queue an email (WRITE_ALL on EMAILS by default). */
export const serviceAuth = (
  service: string,
  accessResources = [{ accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL, resource: RESOURCE.EMAILS }]
) => bearer(createServiceToken(service, accessResources));

// ------------------------------------------------------------- templates ---

type TestData = { name: string; code: string };

/**
 * Registers a template with a unique name for the test file and removes it
 * after the file. Data: `name` (text, 1 to 100) and `code` (6 digits).
 */
export const useTestTemplate = (
  overrides: Partial<EmailTemplate<TestData>> = {}
): EmailTemplate<TestData> => {
  const template: EmailTemplate<TestData> = {
    name: `test-${unique()}`,
    callers: [...EMAIL_CALLER_SERVICES],
    dataSchema: {
      name: { isString: { bail: true }, trim: true, isLength: { options: { min: 1, max: 100 } } },
      code: { isString: { bail: true }, matches: { options: /^\d{6}$/ } },
    },
    texts: {
      en: {
        subject: ({ name }) => `Your code, ${name}`,
        text: ({ name, code }, { link }) =>
          `Hello ${name},\n\nyour code is ${code}.\n\nOpen ${link("/confirm", { fragment: { code } })}`,
        html: ({ name, code }, { link }) =>
          html`<p>Hello ${name},</p><p>your code is <strong>${code}</strong>.</p><p><a href="${link("/confirm", { fragment: { code } })}">Open</a></p>`,
      },
    },
    ...overrides,
  };
  let unregister: (() => void) | undefined;
  beforeAll(() => {
    unregister = registerTemplate(template);
  });
  afterAll(() => unregister?.());
  return template;
};

// ----------------------------------------------------------- mail catcher ---

export const TEST_SMTP: SmtpConfig = {
  host: "127.0.0.1",
  port: 1026,
  tls: "off",
  from: "Dentini tests <no-reply@dentini.test>",
  connectionTimeoutMs: 5_000,
  greetingTimeoutMs: 5_000,
  socketTimeoutMs: 10_000,
};

export const MAILPIT_API = "http://127.0.0.1:8026/api/v1";

export type MailpitAddress = { Name: string; Address: string };
export type MailpitSummary = {
  ID: string;
  MessageID: string;
  Subject: string;
  To: MailpitAddress[];
  Cc: MailpitAddress[] | null;
  Bcc: MailpitAddress[] | null;
};
export type MailpitMessage = MailpitSummary & {
  From: MailpitAddress;
  Text: string;
  HTML: string;
};

const mailpit = async (path: string, init?: RequestInit) => {
  const response = await fetch(`${MAILPIT_API}${path}`, init);
  if (!response.ok)
    throw new Error(
      `Test Mailpit answered ${response.status} on ${path}; is it running (pnpm test:db:up)?`
    );
  return response;
};

/** A recipient address no other test uses. */
export const uniqueRecipient = () => `rcpt-${unique()}@example.test`;

/** The messages addressed to `address`, newest first. */
export const messagesTo = async (address: string): Promise<MailpitSummary[]> => {
  const query = encodeURIComponent(`to:"${address}"`);
  const response = await mailpit(`/search?query=${query}&limit=50`);
  const { messages } = (await response.json()) as { messages: MailpitSummary[] };
  return messages.filter((message) =>
    message.To.some((to) => to.Address.toLowerCase() === address.toLowerCase())
  );
};

/** Waits until `count` messages to `address` arrived (and no more), then returns them. */
export const waitForMessages = async (address: string, count = 1, timeoutMs = 10_000) => {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const messages = await messagesTo(address);
    if (messages.length >= count) return messages;
    if (Date.now() > deadline)
      throw new Error(`Expected ${count} message(s) to ${address}, got ${messages.length}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
};

export const readMessage = async (id: string): Promise<MailpitMessage> =>
  (await (await mailpit(`/message/${id}`)).json()) as MailpitMessage;

/** The raw headers of a message, by name. */
export const readHeaders = async (id: string): Promise<Record<string, string[]>> =>
  (await (await mailpit(`/message/${id}/headers`)).json()) as Record<string, string[]>;

/** Deletes the messages to these recipients only. */
export const deleteMessagesTo = async (addresses: string[]) => {
  const ids: string[] = [];
  for (const address of addresses) ids.push(...(await messagesTo(address)).map((m) => m.ID));
  if (ids.length > 0)
    await mailpit("/messages", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ IDs: ids }),
    });
};

/** Every address handed out by `recipients.next()` in a file is cleaned up after each test. */
export const useRecipients = () => {
  const used: string[] = [];
  afterEach(async () => {
    await deleteMessagesTo(used.splice(0));
  });
  return {
    next: () => {
      const address = uniqueRecipient();
      used.push(address);
      return address;
    },
  };
};

/** A local TCP port with nothing listening on it (SMTP is unreachable there). */
export const closedPort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });

// ----------------------------------------------------------------- worker ---

export const TEST_WORKER_CONFIG: WorkerConfig = {
  pollIntervalMs: 60_000,
  maxAttempts: 3,
  retryBaseDelayMs: 1_000,
  retryMaxDelayMs: 3_000,
  leaseMs: 30_000,
};

/**
 * Contact details by user id, as the auth API would answer them. A contact
 * is confirmed unless it says `emailConfirmed: false`.
 */
export const contactBook = () => {
  const contacts = new Map<string, UserContact>();
  return {
    add: (contact: Omit<UserContact, "emailConfirmed"> & { emailConfirmed?: boolean }) => {
      const userId = fakeObjectId();
      contacts.set(userId, { ...contact, emailConfirmed: contact.emailConfirmed ?? true });
      return userId;
    },
    getContact: async (userId: string) => contacts.get(userId) ?? null,
  };
};

/** A worker on the test database and the test Mailpit (never started unless a test does it). */
export const testWorker = (
  overrides: Partial<EmailWorkerDependencies> & Pick<EmailWorkerDependencies, "getContact">
): EmailWorker => {
  const mailer = overrides.mailer ?? createMailer(TEST_SMTP);
  return createEmailWorker({
    config: TEST_WORKER_CONFIG,
    mailer,
    renderContext: renderContext(DEFAULTS.BASE_URL),
    ...overrides,
  });
};

/** An email stored directly in the outbox, due now unless overridden. */
export const storeEmail = (fields: Record<string, unknown>) =>
  Emails.create({
    idempotencyKey: `test:${unique()}`,
    requestedBy: "auth",
    data: {},
    ...fields,
  });
