/**
 * The worker against the test database and the test Mailpit: real SMTP,
 * mail read back through Mailpit's HTTP API. The auth API is replaced by a
 * contact book (getContact), so each test controls its recipient.
 */
import Emails from "models/emails";
import { AuthApiError } from "services/authApi";
import { createMailer, Mailer } from "services/mailer";
import {
  closedPort,
  contactBook,
  messagesTo,
  readHeaders,
  readMessage,
  storeEmail,
  TEST_SMTP,
  TEST_WORKER_CONFIG,
  testWorker,
  useRecipients,
  useTestDatabase,
  useTestTemplate,
  waitForMessages,
} from "test/helpers";
import { afterEach, describe, expect, it, vi } from "vitest";

import { retryDelayMs } from "./index";

useTestDatabase();
const template = useTestTemplate();
const recipients = useRecipients();

const DATA = { name: "Amira", code: "123456" };

// Every worker claims any due email of this file's database: none may be
// left for the next test.
afterEach(async () => {
  await Emails.deleteMany({});
});

/** A user in a fresh contact book, with an address no other test uses. */
const newRecipient = (fullName?: string) => {
  const book = contactBook();
  const email = recipients.next();
  const userId = book.add({ email, username: "amira", ...(fullName !== undefined && { fullName }) });
  return { book, email, userId };
};

const reload = async (id: unknown) => (await Emails.findById(id).lean())!;

describe("delivery", () => {
  it("sends a queued email, marks it sent and wipes its data", async () => {
    const { book, email, userId } = newRecipient("Amira Ben Salah");
    const stored = await storeEmail({ template: template.name, userId, data: DATA });

    expect(await testWorker({ getContact: book.getContact }).runOnce()).toBe(1);

    const [summary] = await waitForMessages(email);
    const message = await readMessage(summary.ID);
    expect(message.To).toEqual([{ Name: "Amira Ben Salah", Address: email }]);
    expect(message.From).toEqual({ Name: "Dentini tests", Address: "no-reply@dentini.test" });
    expect(message.Subject).toBe("Your code, Amira");
    expect(message.Text).toContain("your code is 123456.");
    // The code rides in the fragment, as one-time tokens will.
    expect(message.Text).toContain("https://localhost:3000/confirm#code=123456");
    expect(message.HTML).toContain('href="https://localhost:3000/confirm#code=123456"');
    expect(message.HTML).toContain("<strong>123456</strong>");
    expect(message.HTML).toContain("Dentini");

    const after = await reload(stored._id);
    expect(after).toMatchObject({ status: "sent", attempts: 1 });
    expect(after.sentAt).toBeInstanceOf(Date);
    expect(after.completedAt).toBeInstanceOf(Date);
    expect(`<${summary.MessageID}>`).toBe(after.messageId);
    expect(after).not.toHaveProperty("data");
    expect(after).not.toHaveProperty("leaseOwner");
    expect(after).not.toHaveProperty("leaseUntil");
  });

  it("greets by username when the account has no full name", async () => {
    const { book, email, userId } = newRecipient();
    await storeEmail({ template: template.name, userId, data: DATA });

    await testWorker({ getContact: book.getContact }).runOnce();

    const [summary] = await waitForMessages(email);
    expect(summary.To).toEqual([{ Name: "amira", Address: email }]);
  });

  it("does nothing when no email is due", async () => {
    const { book, userId } = newRecipient();
    const later = await storeEmail({
      template: template.name,
      userId,
      data: DATA,
      nextAttemptAt: new Date(Date.now() + 60_000),
    });

    await testWorker({ getContact: book.getContact }).runOnce();

    expect((await reload(later._id)).status).toBe("queued");
  });
});

describe("escaping", () => {
  it("escapes every data value in the HTML", async () => {
    const { book, email, userId } = newRecipient();
    await storeEmail({
      template: template.name,
      userId,
      data: { name: `<img src="https://tracker.example/x.png"><script>alert(1)</script>"'&`, code: "123456" },
    });

    await testWorker({ getContact: book.getContact }).runOnce();

    const message = await readMessage((await waitForMessages(email))[0].ID);
    expect(message.HTML).not.toContain("<img");
    expect(message.HTML).not.toContain("<script");
    expect(message.HTML).toContain(
      "&lt;img src=&quot;https://tracker.example/x.png&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&quot;&#39;&amp;"
    );
  });

  it("keeps CR, LF and other control characters out of the subject and the recipient's name", async () => {
    const book = contactBook();
    const email = recipients.next();
    const intruder = recipients.next();
    const userId = book.add({
      email,
      username: "amira",
      fullName: `Amira\r\nBcc: ${intruder}\r\nX-Injected: yes`,
    });
    await storeEmail({
      template: template.name,
      userId,
      data: { name: `Amira\r\nBcc: ${intruder}\nX-Injected: yes\u0000\u0007`, code: "123456" },
    });

    await testWorker({ getContact: book.getContact }).runOnce();

    const [summary] = await waitForMessages(email);
    expect(summary.To).toEqual([{ Name: `Amira Bcc: ${intruder} X-Injected: yes`, Address: email }]);
    expect(summary.Bcc ?? []).toEqual([]);
    expect(summary.Cc ?? []).toEqual([]);
    expect(summary.Subject).toBe(`Your code, Amira Bcc: ${intruder} X-Injected: yes`);
    const headers = await readHeaders(summary.ID);
    expect(Object.keys(headers).map((name) => name.toLowerCase())).not.toContain("x-injected");
    expect(Object.keys(headers).map((name) => name.toLowerCase())).not.toContain("bcc");
    expect(await messagesTo(intruder)).toEqual([]);
  });
});

describe("retries", () => {
  it("retries with a growing delay while SMTP is unreachable, then fails and wipes the data", async () => {
    const { book, userId } = newRecipient();
    const port = await closedPort();
    const worker = testWorker({
      getContact: book.getContact,
      mailer: createMailer({ ...TEST_SMTP, port }),
    });
    const stored = await storeEmail({ template: template.name, userId, data: DATA });
    const delays: number[] = [];

    for (let attempt = 1; attempt <= TEST_WORKER_CONFIG.maxAttempts; attempt += 1) {
      const before = Date.now();
      await worker.runOnce();
      const after = await reload(stored._id);
      expect(after.attempts).toBe(attempt);
      expect(after.lastError).toMatch(/^SMTP E[A-Z]+ ECONNREFUSED$/);
      if (attempt < TEST_WORKER_CONFIG.maxAttempts) {
        expect(after.status).toBe("queued");
        expect(after.data).toEqual(DATA);
        delays.push(after.nextAttemptAt.getTime() - before);
        // Due again now, without waiting for the delay.
        await Emails.updateOne({ _id: stored._id }, { $set: { nextAttemptAt: new Date() } });
      } else {
        expect(after.status).toBe("failed");
        expect(after.completedAt).toBeInstanceOf(Date);
        expect(after).not.toHaveProperty("data");
        expect(after).not.toHaveProperty("sentAt");
      }
    }
    // 1 s, then 2 s (base 1 s doubled; the maximum is 3 s).
    expect(delays[0]).toBeGreaterThanOrEqual(1_000);
    expect(delays[0]).toBeLessThan(1_900);
    expect(delays[1]).toBeGreaterThanOrEqual(2_000);
    expect(delays[1]).toBeLessThan(2_900);
  });

  it("computes the delay as base times two per failed attempt, up to the maximum", () => {
    const config = { ...TEST_WORKER_CONFIG, retryBaseDelayMs: 30_000, retryMaxDelayMs: 600_000 };

    expect([1, 2, 3, 4, 5, 6, 7].map((attempts) => retryDelayMs(config, attempts))).toEqual([
      30_000, 60_000, 120_000, 240_000, 480_000, 600_000, 600_000,
    ]);
  });

  it("does not retry an email the SMTP server refused for good", async () => {
    const { book, userId } = newRecipient();
    const mailer: Mailer = {
      send: async () => {
        throw Object.assign(new Error("550 no such mailbox"), {
          code: "EENVELOPE",
          responseCode: 550,
          permanent: true,
          response: "550 5.1.1 <someone@example.test>: no such mailbox",
        });
      },
      close: () => undefined,
    };
    const stored = await storeEmail({ template: template.name, userId, data: DATA });

    await testWorker({ getContact: book.getContact, mailer }).runOnce();

    const after = await reload(stored._id);
    expect(after).toMatchObject({ status: "failed", attempts: 1, lastError: "SMTP EENVELOPE 550" });
    expect(after.lastError).not.toContain("example.test");
    expect(after).not.toHaveProperty("data");
  });

  it("retries when the auth API cannot answer", async () => {
    const stored = await storeEmail({ template: template.name, userId: "6650aa0000000000000000aa", data: DATA });

    await testWorker({
      getContact: async () => {
        throw new AuthApiError(503, "The auth API answered 503: down");
      },
    }).runOnce();

    const after = await reload(stored._id);
    expect(after).toMatchObject({ status: "queued", attempts: 1, lastError: "AUTH_API 503" });
    expect(after.data).toEqual(DATA);
  });
});

describe("skipped and failed for good", () => {
  it("skips an email whose notAfter has passed, never sending it late", async () => {
    const { book, email, userId } = newRecipient();
    const stored = await storeEmail({
      template: template.name,
      userId,
      data: DATA,
      notAfter: new Date(Date.now() - 1_000),
    });
    const getContact = vi.fn(book.getContact);

    await testWorker({ getContact }).runOnce();

    const after = await reload(stored._id);
    expect(after).toMatchObject({ status: "skipped", lastError: "NOT_AFTER_PASSED" });
    expect(after.completedAt).toBeInstanceOf(Date);
    expect(after).not.toHaveProperty("data");
    expect(getContact).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(await messagesTo(email)).toEqual([]);
  });

  it("sends an email whose notAfter is still ahead", async () => {
    const { book, email, userId } = newRecipient();
    await storeEmail({
      template: template.name,
      userId,
      data: DATA,
      notAfter: new Date(Date.now() + 60_000),
    });

    await testWorker({ getContact: book.getContact }).runOnce();

    expect(await waitForMessages(email)).toHaveLength(1);
  });

  it("skips an email to an account that no longer exists", async () => {
    const stored = await storeEmail({ template: template.name, userId: "6650aa0000000000000000ab", data: DATA });

    await testWorker({ getContact: async () => null }).runOnce();

    const after = await reload(stored._id);
    expect(after).toMatchObject({ status: "skipped", lastError: "USER_NOT_FOUND", attempts: 1 });
    expect(after).not.toHaveProperty("data");
  });

  it("fails an email whose template is not registered (any more)", async () => {
    const { book, userId } = newRecipient();
    const stored = await storeEmail({ template: "no-such-template", userId, data: DATA });

    await testWorker({ getContact: book.getContact }).runOnce();

    const after = await reload(stored._id);
    expect(after).toMatchObject({ status: "failed", lastError: "UNKNOWN_TEMPLATE" });
    expect(after).not.toHaveProperty("data");
  });

  it("fails an email whose address is not usable", async () => {
    const book = contactBook();
    const userId = book.add({ email: "not an address", username: "amira" });
    const stored = await storeEmail({ template: template.name, userId, data: DATA });

    await testWorker({ getContact: book.getContact }).runOnce();

    expect(await reload(stored._id)).toMatchObject({ status: "failed", lastError: "UNUSABLE_ADDRESS" });
  });
});

describe("claims", () => {
  it("never lets two workers send the same email", async () => {
    const { book, email, userId } = newRecipient();
    const stored = await storeEmail({ template: template.name, userId, data: DATA });
    const workers = [1, 2, 3].map(() => testWorker({ getContact: book.getContact }));

    const handled = await Promise.all(workers.map((worker) => worker.runOnce()));

    expect(handled.reduce((sum, count) => sum + count, 0)).toBe(1);
    await waitForMessages(email);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(await messagesTo(email)).toHaveLength(1);
    expect(await reload(stored._id)).toMatchObject({ status: "sent", attempts: 1 });
  });

  it("recovers an email whose worker died while sending, once its lease has run out", async () => {
    const { book, email, userId } = newRecipient();
    const stuck = await storeEmail({
      template: template.name,
      userId,
      data: DATA,
      status: "sending",
      attempts: 1,
      leaseOwner: "a-worker-that-died",
      leaseUntil: new Date(Date.now() - 1_000),
    });

    await testWorker({ getContact: book.getContact }).runOnce();

    expect(await waitForMessages(email)).toHaveLength(1);
    expect(await reload(stuck._id)).toMatchObject({ status: "sent", attempts: 2 });
  });

  it("leaves an email alone while another worker's lease runs", async () => {
    const { book, userId } = newRecipient();
    const held = await storeEmail({
      template: template.name,
      userId,
      data: DATA,
      status: "sending",
      attempts: 1,
      leaseOwner: "a-live-worker",
      leaseUntil: new Date(Date.now() + 60_000),
    });

    expect(await testWorker({ getContact: book.getContact }).runOnce()).toBe(0);
    expect(await reload(held._id)).toMatchObject({ status: "sending", leaseOwner: "a-live-worker" });
  });

  it("fails, without sending, a recovered email that already used its last attempt", async () => {
    const { book, email, userId } = newRecipient();
    const stuck = await storeEmail({
      template: template.name,
      userId,
      data: DATA,
      status: "sending",
      attempts: TEST_WORKER_CONFIG.maxAttempts,
      leaseOwner: "a-worker-that-died",
      leaseUntil: new Date(Date.now() - 1_000),
      lastError: "SMTP ETIMEDOUT",
    });

    await testWorker({ getContact: book.getContact }).runOnce();

    expect(await reload(stuck._id)).toMatchObject({ status: "failed", lastError: "SMTP ETIMEDOUT" });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(await messagesTo(email)).toEqual([]);
  });
});

describe("the loop", () => {
  it("sends at once when kicked, and stops cleanly", async () => {
    const { book, email, userId } = newRecipient();
    const worker = testWorker({ getContact: book.getContact });
    worker.start();
    try {
      // The first run finds nothing; the next one only comes when kicked
      // (the poll interval is a minute).
      await new Promise((resolve) => setTimeout(resolve, 200));
      await storeEmail({ template: template.name, userId, data: DATA });
      worker.kick();

      expect(await waitForMessages(email, 1, 5_000)).toHaveLength(1);
    } finally {
      await worker.stop();
    }
  });

  it("does not run after stop()", async () => {
    const { book, userId } = newRecipient();
    const worker = testWorker({ getContact: book.getContact });
    worker.start();
    await worker.stop();
    const stored = await storeEmail({ template: template.name, userId, data: DATA });

    worker.kick();
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect((await reload(stored._id)).status).toBe("queued");
  });
});

describe("the outbox's indexes", () => {
  it("deletes completed emails 30 days after completedAt, and only those", async () => {
    const indexes = await Emails.collection.indexes();

    expect(indexes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: { completedAt: 1 },
          expireAfterSeconds: 30 * 24 * 60 * 60,
        }),
        expect.objectContaining({
          key: { requestedBy: 1, idempotencyKey: 1 },
          unique: true,
          name: "one_email_per_service_and_idempotency_key",
        }),
      ])
    );
  });
});
