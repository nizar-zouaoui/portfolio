/**
 * Who may be mailed (criterion C57), against the test database and the test
 * Mailpit: each template's recipient policy, enforced by the worker right
 * before the send, and the production templates (email confirmation, change
 * of address, password reset and its notice) queued through the route and
 * delivered for real.
 */
import Emails from "models/emails";
import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import { PRODUCTION_TEMPLATES } from "templates/production";
import { recipientPolicyOf, registerTemplate } from "templates/registry";
import {
  app,
  BASE,
  contactBook,
  messagesTo,
  readMessage,
  request,
  serviceAuth,
  storeEmail,
  testWorker,
  unique,
  useRecipients,
  useTestDatabase,
  useTestTemplate,
  waitForMessages,
} from "test/helpers";
import { afterEach, describe, expect, it } from "vitest";
import { setActiveWorker } from "worker/active";

import { SKIP_CODES } from "./index";

useTestDatabase();
const recipients = useRecipients();
const confirmedOnly = useTestTemplate();
const anyAddress = useTestTemplate({
  name: `test-any-${unique()}`,
  recipient: "any",
  recipientReason: "A test of the any policy.",
});
const pendingOnly = useTestTemplate({ name: `test-pending-${unique()}`, recipient: "pending" });

const DATA = { name: "Amira", code: "123456" };

afterEach(async () => {
  setActiveWorker(undefined);
  await Emails.deleteMany({});
});

const reload = async (id: unknown) => (await Emails.findById(id).lean())!;

/** A token as the auth API makes it (never a real one). */
const testToken = () => randomBytes(32).toString("base64url");

describe("the recipient policy", () => {
  it("confirmed (the default): skips an unconfirmed address, sends nothing and wipes the data", async () => {
    const book = contactBook();
    const email = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: false });
    const stored = await storeEmail({ template: confirmedOnly.name, userId, data: DATA });

    await testWorker({ getContact: book.getContact }).runOnce();

    const after = await reload(stored._id);
    expect(after).toMatchObject({ status: "skipped", lastError: SKIP_CODES.ADDRESS_NOT_CONFIRMED });
    expect(after).not.toHaveProperty("data");
    expect(await messagesTo(email)).toHaveLength(0);
  });

  it("confirmed: sends to a confirmed address, never to the pending one", async () => {
    const book = contactBook();
    const email = recipients.next();
    const pending = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: true, pendingEmail: pending });
    await storeEmail({ template: confirmedOnly.name, userId, data: DATA });

    await testWorker({ getContact: book.getContact }).runOnce();

    expect(await waitForMessages(email)).toHaveLength(1);
    expect(await messagesTo(pending)).toHaveLength(0);
  });

  it("any: sends to an unconfirmed address", async () => {
    const book = contactBook();
    const email = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: false });
    const stored = await storeEmail({ template: anyAddress.name, userId, data: DATA });

    await testWorker({ getContact: book.getContact }).runOnce();

    expect(await waitForMessages(email)).toHaveLength(1);
    expect((await reload(stored._id)).status).toBe("sent");
  });

  it("pending: sends to the pending address only", async () => {
    const book = contactBook();
    const email = recipients.next();
    const pending = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: true, pendingEmail: pending });
    await storeEmail({ template: pendingOnly.name, userId, data: DATA });

    await testWorker({ getContact: book.getContact }).runOnce();

    const [summary] = await waitForMessages(pending);
    expect(summary.To).toEqual([{ Name: "amira", Address: pending }]);
    expect(await messagesTo(email)).toHaveLength(0);
  });

  it("pending: skips the email when no address is pending (the change was cancelled)", async () => {
    const book = contactBook();
    const email = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: true });
    const stored = await storeEmail({ template: pendingOnly.name, userId, data: DATA });

    await testWorker({ getContact: book.getContact }).runOnce();

    expect(await reload(stored._id)).toMatchObject({
      status: "skipped",
      lastError: SKIP_CODES.NO_PENDING_ADDRESS,
    });
    expect(await messagesTo(email)).toHaveLength(0);
  });

  it("lets only the confirmation and the reset email reach an address that is not confirmed (C57)", () => {
    const unconfirmed = PRODUCTION_TEMPLATES.filter((template) => recipientPolicyOf(template) === "any");
    expect(unconfirmed.map((template) => template.name).sort()).toEqual(["email-confirmation", "password-reset"]);
  });

  it("refuses to register a template for any address without a stated reason", () => {
    expect(() =>
      registerTemplate({ ...confirmedOnly, name: `test-noreason-${unique()}`, recipient: "any" })
    ).toThrow(/recipientReason/);
    // Reflect.apply takes untyped arguments: a template written in JavaScript can say anything.
    expect(() =>
      Reflect.apply(registerTemplate, undefined, [
        { ...confirmedOnly, name: `test-badpolicy-${unique()}`, recipient: "everyone" },
      ])
    ).toThrow(/recipient policy/);
  });
});

/** Queues through the route, as the auth API does, then runs the worker. */
const queueAndSend = async (
  book: ReturnType<typeof contactBook>,
  userId: string,
  template: string,
  data: Record<string, unknown>
) => {
  const queued = await request(app)
    .post(`${BASE}/emails`)
    .set("Authorization", serviceAuth("auth"))
    .send({ template, to: { userId }, data, idempotencyKey: `${template}:${unique()}` });
  expect(queued.status).toBe(201);
  await testWorker({ getContact: book.getContact }).runOnce();
  return queued.body.id as string;
};

/** Every document of every collection of this file's database, as text. */
const wholeDatabase = async () => {
  const db = mongoose.connection.db!;
  const texts: string[] = [];
  for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray())
    texts.push(JSON.stringify(await db.collection(name).find({}).toArray()));
  return texts.join("\n");
};

describe("email-confirmation", () => {
  it("reaches an unconfirmed address with the link in the fragment, its lifetime and the ignore line", async () => {
    const book = contactBook();
    const email = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: false });
    const token = testToken();

    const id = await queueAndSend(book, userId, "email-confirmation", { token, validHours: 24 });

    const [summary] = await waitForMessages(email);
    const message = await readMessage(summary.ID);
    const link = `https://localhost:3000/confirm-email#token=${token}`;
    expect(message.Subject).toBe("Confirm your email address for Dentini");
    expect(message.Text).toContain(link);
    expect(message.HTML).toContain(`href="${link}"`);
    expect(message.Text).not.toContain("?token=");
    expect(message.Text).toContain("for 24 hours");
    expect(message.Text).toContain("you can ignore this email");
    expect(message.Text).toContain("Confirm only if you created the account yourself.");
    expect(message.Text).toContain("press \"Confirm this email address\"");
    expect(await reload(id)).not.toHaveProperty("data");
    expect(await wholeDatabase()).not.toContain(token);
  });

  it.each([
    ["a malformed token", { token: "short", validHours: 24 }],
    ["hours out of range", { token: "A".repeat(43), validHours: 500 }],
    ["an extra field", { token: "A".repeat(43), validHours: 24, email: "x@example.test" }],
  ])("is refused at queueing with %s, never echoing the token", async (_case, data) => {
    const response = await request(app)
      .post(`${BASE}/emails`)
      .set("Authorization", serviceAuth("auth"))
      .send({ template: "email-confirmation", to: { userId: "0".repeat(24) }, data, idempotencyKey: `t:${unique()}` });

    expect(response.status).toBe(422);
    expect(JSON.stringify(response.body)).not.toContain("short");
  });
});

describe("email-change-confirmation", () => {
  it("goes to the pending address only, with its link", async () => {
    const book = contactBook();
    const email = recipients.next();
    const pending = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: true, pendingEmail: pending });
    const token = testToken();

    await queueAndSend(book, userId, "email-change-confirmation", { token, validHours: 24 });

    const [summary] = await waitForMessages(pending);
    const message = await readMessage(summary.ID);
    expect(message.Subject).toBe("Confirm your new email address for Dentini");
    expect(message.Text).toContain(`https://localhost:3000/confirm-email#token=${token}`);
    expect(message.Text).toContain("for 24 hours");
    expect(message.Text).toContain("you can ignore this email");
    expect(await messagesTo(email)).toHaveLength(0);
  });
});

describe("email-change-requested", () => {
  it("is skipped for an unconfirmed current address (C57): nothing is sent to either address", async () => {
    const book = contactBook();
    const email = recipients.next();
    const pending = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: false, pendingEmail: pending });

    const id = await queueAndSend(book, userId, "email-change-requested", {
      maskedNewEmail: "rc***@e***.test",
      validHours: 24,
    });

    expect(await reload(id)).toMatchObject({ status: "skipped", lastError: SKIP_CODES.ADDRESS_NOT_CONFIRMED });
    expect(await messagesTo(email)).toHaveLength(0);
    expect(await messagesTo(pending)).toHaveLength(0);
  });

  it("tells a confirmed current address, with the new one masked and no link token", async () => {
    const book = contactBook();
    const email = recipients.next();
    const pending = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: true, pendingEmail: pending });

    await queueAndSend(book, userId, "email-change-requested", {
      maskedNewEmail: "rc***@e***.test",
      validHours: 24,
    });

    const [summary] = await waitForMessages(email);
    const message = await readMessage(summary.ID);
    expect(message.Subject).toBe("A change of your Dentini email address was requested");
    expect(message.Text).toContain("rc***@e***.test");
    expect(message.Text).not.toContain(pending);
    expect(message.HTML).not.toContain(pending);
    expect(message.Text).not.toContain("#token=");
    expect(message.Text).toContain("confirmed within 24 hours");
    expect(await messagesTo(pending)).toHaveLength(0);
  });

  it("refuses an unmasked address at queueing", async () => {
    const response = await request(app)
      .post(`${BASE}/emails`)
      .set("Authorization", serviceAuth("auth"))
      .send({
        template: "email-change-requested",
        to: { userId: "0".repeat(24) },
        data: { maskedNewEmail: "full.address@example.test", validHours: 24 },
        idempotencyKey: `t:${unique()}`,
      });

    expect(response.status).toBe(422);
  });
});

describe("password-reset", () => {
  it("reaches an unconfirmed address (C57's exception) with the link in the fragment, its lifetime, once, and the ignore line", async () => {
    const book = contactBook();
    const email = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: false });
    const token = testToken();

    const id = await queueAndSend(book, userId, "password-reset", { token, validMinutes: 30 });

    const [summary] = await waitForMessages(email);
    const message = await readMessage(summary.ID);
    const link = `https://localhost:3000/reset-password#token=${token}`;
    expect(message.Subject).toBe("Reset your Dentini password");
    expect(message.Text).toContain(link);
    expect(message.HTML).toContain(`href="${link}"`);
    expect(message.Text).not.toContain("?token=");
    expect(message.Text).toContain("The link works once, for 30 minutes.");
    expect(message.Text).toContain("you can ignore this email: your password stays as it is");
    expect(await reload(id)).not.toHaveProperty("data");
    expect(await wholeDatabase()).not.toContain(token);
  });

  it("goes to the account's address, never to a pending one", async () => {
    const book = contactBook();
    const email = recipients.next();
    const pending = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: true, pendingEmail: pending });

    await queueAndSend(book, userId, "password-reset", { token: testToken(), validMinutes: 30 });

    expect(await waitForMessages(email)).toHaveLength(1);
    expect(await messagesTo(pending)).toHaveLength(0);
  });

  it.each([
    ["a malformed token", { token: "short", validMinutes: 30 }],
    ["minutes out of range", { token: "A".repeat(43), validMinutes: 5000 }],
    ["hours instead of minutes", { token: "A".repeat(43), validHours: 1 }],
  ])("is refused at queueing with %s", async (_case, data) => {
    const response = await request(app)
      .post(`${BASE}/emails`)
      .set("Authorization", serviceAuth("auth"))
      .send({ template: "password-reset", to: { userId: "0".repeat(24) }, data, idempotencyKey: `t:${unique()}` });

    expect(response.status).toBe(422);
    expect(JSON.stringify(response.body)).not.toContain("short");
  });
});

describe("password-changed", () => {
  it("is skipped for an unconfirmed address (C57)", async () => {
    const book = contactBook();
    const email = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: false });

    const id = await queueAndSend(book, userId, "password-changed", {});

    expect(await reload(id)).toMatchObject({ status: "skipped", lastError: SKIP_CODES.ADDRESS_NOT_CONFIRMED });
    expect(await messagesTo(email)).toHaveLength(0);
  });

  it("tells a confirmed address that every device was signed out and where to reset, with no token", async () => {
    const book = contactBook();
    const email = recipients.next();
    const userId = book.add({ email, username: "amira", emailConfirmed: true });

    await queueAndSend(book, userId, "password-changed", {});

    const [summary] = await waitForMessages(email);
    const message = await readMessage(summary.ID);
    expect(message.Subject).toBe("Your Dentini password was changed");
    expect(message.Text).toContain("every device that was signed in to it was signed out");
    expect(message.Text).toContain("https://localhost:3000/forgot-password");
    expect(message.HTML).toContain('href="https://localhost:3000/forgot-password"');
    expect(message.Text).not.toMatch(/token/i);
    expect(message.HTML).not.toMatch(/token=/i);
  });

  it("refuses any data at queueing", async () => {
    const response = await request(app)
      .post(`${BASE}/emails`)
      .set("Authorization", serviceAuth("auth"))
      .send({
        template: "password-changed",
        to: { userId: "0".repeat(24) },
        data: { password: "x" },
        idempotencyKey: `t:${unique()}`,
      });

    expect(response.status).toBe(422);
  });
});
