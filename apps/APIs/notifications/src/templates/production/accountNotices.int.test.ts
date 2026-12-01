/**
 * The account notices (email step 5, criteria C56, C57): the doctor
 * application's approval and refusal (queued by the practices API) and the
 * link of an account to a patient record (queued by the medical-histories
 * API), queued through the route and delivered for real to the test
 * Mailpit: the right page, nothing an administrator or a record holds, values
 * escaped, extra or malformed data refused, and only a confirmed address.
 */
import Emails from "models/emails";
import {
  app,
  BASE,
  contactBook,
  messagesTo,
  readMessage,
  request,
  serviceAuth,
  testWorker,
  unique,
  useRecipients,
  useTestDatabase,
  waitForMessages,
} from "test/helpers";
import { afterEach, describe, expect, it } from "vitest";
import "./index";

import { SKIP_CODES } from "../../worker";

useTestDatabase();
const recipients = useRecipients();

afterEach(async () => {
  await Emails.deleteMany({});
});

const DASHBOARD = "https://localhost:3000/dashboard";
const APPLICATION = "https://localhost:3000/application";
const APPOINTMENTS = "https://localhost:3000/appointments";

type Caller = "practices" | "medical-histories";

const queue = (caller: Caller, template: string, userId: string, data: Record<string, unknown>) =>
  request(app)
    .post(`${BASE}/emails`)
    .set("Authorization", serviceAuth(caller))
    .send({ template, to: { userId }, data, idempotencyKey: `${template}:${unique()}` });

/** Queues as `caller`, sends, and answers the stored id and the recipient's address. */
const deliver = async (caller: Caller, template: string, data: Record<string, unknown> = {}, confirmed = true) => {
  const book = contactBook();
  const email = recipients.next();
  const userId = book.add({ email, username: "amira", emailConfirmed: confirmed });
  const queued = await queue(caller, template, userId, data);
  expect(queued.status).toBe(201);
  await testWorker({ getContact: book.getContact }).runOnce();
  return { email, id: queued.body.id as string };
};

const message = async (email: string) => {
  const [summary] = await waitForMessages(email);
  return readMessage(summary.ID);
};

describe("doctor-application-approved", () => {
  it("says it was approved, that the dashboard is available, and links to it", async () => {
    const { email } = await deliver("practices", "doctor-application-approved");
    const sent = await message(email);
    expect(sent.Subject).toMatch(/doctor application was approved$/);
    expect(sent.Text).toContain("was approved. The dashboard is now available to your account.");
    expect(sent.Text).toContain(DASHBOARD);
    expect(sent.HTML).toContain(`href="${DASHBOARD}"`);
    expect(sent.Text).not.toMatch(/token|#/i);
  });

  it("is skipped for an address that is not confirmed (C57)", async () => {
    const { email, id } = await deliver("practices", "doctor-application-approved", {}, false);
    expect(await Emails.findById(id).lean()).toMatchObject({
      status: "skipped",
      lastError: SKIP_CODES.ADDRESS_NOT_CONFIRMED,
    });
    expect(await messagesTo(email)).toHaveLength(0);
  });
});

describe("doctor-application-refused", () => {
  it("says it was not approved and points to the application page", async () => {
    const { email } = await deliver("practices", "doctor-application-refused");
    const sent = await message(email);
    expect(sent.Subject).toMatch(/doctor application was not approved$/);
    expect(sent.Text).toContain("was not approved.");
    expect(sent.Text).toContain("The details are on your application page:");
    expect(sent.Text).toContain(APPLICATION);
    expect(sent.HTML).toContain(`href="${APPLICATION}"`);
  });

  it("is skipped for an address that is not confirmed (C57)", async () => {
    const { email, id } = await deliver("practices", "doctor-application-refused", {}, false);
    expect(await Emails.findById(id).lean()).toMatchObject({
      status: "skipped",
      lastError: SKIP_CODES.ADDRESS_NOT_CONFIRMED,
    });
    expect(await messagesTo(email)).toHaveLength(0);
  });

  it("takes no text an administrator typed: a reason is refused, not mailed", async () => {
    const response = await queue("practices", "doctor-application-refused", "0".repeat(24), {
      reason: "Licence not found",
    });
    expect(response.status).toBe(422);
    expect(JSON.stringify(response.body)).toContain("data.reason");
  });
});

describe("account-linked", () => {
  it("names the practice, says what the link means and where to remove it", async () => {
    const { email } = await deliver("medical-histories", "account-linked", { practiceName: "Clinique du Lac" });
    const sent = await message(email);
    expect(sent.Subject).toMatch(/^Clinique du Lac linked your .+ account to a patient record$/);
    expect(sent.Text).toContain("Clinique du Lac linked your");
    expect(sent.Text).toContain("the appointments the practice enters for this record appear under your appointments");
    expect(sent.Text).toContain(APPOINTMENTS);
    expect(sent.Text).toContain('choose "Remove my connection to this practice"');
    expect(sent.HTML).toContain(`href="${APPOINTMENTS}"`);
    expect(sent.Text).not.toMatch(/token|birth|phone|\+216/i);
  });

  it("goes without the practice's name when it is not known", async () => {
    const { email } = await deliver("medical-histories", "account-linked");
    const sent = await message(email);
    expect(sent.Subject).toMatch(/^A practice linked your .+ account to a patient record$/);
    expect(sent.Text).toContain("A practice linked your");
  });

  it("escapes the practice's name in HTML", async () => {
    const { email } = await deliver("medical-histories", "account-linked", { practiceName: "Lac <b>& Co</b>" });
    const sent = await message(email);
    expect(sent.HTML).toContain("Lac &lt;b&gt;&amp; Co&lt;/b&gt; linked your");
    expect(sent.HTML).not.toContain("<b>& Co</b>");
  });

  it("is skipped for an address that is not confirmed (C57)", async () => {
    const { email, id } = await deliver("medical-histories", "account-linked", {}, false);
    expect(await Emails.findById(id).lean()).toMatchObject({
      status: "skipped",
      lastError: SKIP_CODES.ADDRESS_NOT_CONFIRMED,
    });
    expect(await messagesTo(email)).toHaveLength(0);
  });
});

describe("the data at queueing", () => {
  it.each([
    ["practices", "doctor-application-approved", { practiceName: "Smile" }],
    ["practices", "doctor-application-approved", { reason: "x" }],
    ["practices", "doctor-application-refused", { rejectionReason: "x" }],
    ["practices", "doctor-application-refused", { note: "x" }],
    ["medical-histories", "account-linked", { fullName: "Leila Ben Salah" }],
    ["medical-histories", "account-linked", { birthDate: "1990-04-17" }],
    ["medical-histories", "account-linked", { phoneNumber: "+216 71 123 456" }],
    ["medical-histories", "account-linked", { practiceName: "Clinique\r\nBcc: x@example.test" }],
    ["medical-histories", "account-linked", { practiceName: "" }],
    ["medical-histories", "account-linked", { practiceName: "x".repeat(121) }],
    ["medical-histories", "account-linked", { practiceName: 7 }],
  ] as [Caller, string, Record<string, unknown>][])("refuses %s %s with %j", async (caller, template, data) => {
    expect((await queue(caller, template, "0".repeat(24), data)).status).toBe(422);
  });

  it("goes to a confirmed address for every account notice (C57)", async () => {
    const { PRODUCTION_TEMPLATES } = await import("./index");
    const notices = PRODUCTION_TEMPLATES.filter((template) =>
      ["doctor-application-approved", "doctor-application-refused", "account-linked"].includes(template.name)
    );
    expect(notices).toHaveLength(3);
    for (const template of notices) expect(template.recipient ?? "confirmed").toBe("confirmed");
  });
});
