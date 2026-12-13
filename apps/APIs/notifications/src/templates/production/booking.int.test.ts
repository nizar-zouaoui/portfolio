/**
 * The booking emails (email step 4, criteria C54, C55, C57), queued through
 * the route as the medical-histories API queues them and delivered for real
 * to the test Mailpit: the time in the practice's zone, the right page, the
 * patient's name in the doctor's emails (escaped), nothing clinical, and only
 * to a confirmed address.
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

const STARTS_AT = "2026-12-02T09:30:00.000Z";
const TUNIS = { startsAt: STARTS_AT, timeZone: "Africa/Tunis" };
const SHOWN = "Wednesday 2 December 2026 at 10:30 (Africa/Tunis time, GMT+1)";
const PATIENT_PAGE = "https://localhost:3000/appointments";
const PRACTICE_PAGE = "https://localhost:3000/dashboard/online-bookings";

const queue = (template: string, userId: string, data: Record<string, unknown>) =>
  request(app)
    .post(`${BASE}/emails`)
    .set("Authorization", serviceAuth("medical-histories"))
    .send({ template, to: { userId }, data, idempotencyKey: `${template}:${unique()}` });

/** Queues as the medical-histories API, sends, and reads the one message back. */
const deliver = async (template: string, data: Record<string, unknown>, confirmed = true) => {
  const book = contactBook();
  const email = recipients.next();
  const userId = book.add({ email, username: "amira", emailConfirmed: confirmed });
  const queued = await queue(template, userId, data);
  expect(queued.status).toBe(201);
  await testWorker({ getContact: book.getContact }).runOnce();
  return { email, id: queued.body.id as string };
};

const message = async (email: string) => {
  const [summary] = await waitForMessages(email);
  return readMessage(summary.ID);
};

/** Nothing clinical, no price, no phone number, no token in an email. */
const expectNothingClinical = (text: string) => {
  expect(text).not.toMatch(/token|price|TND|€|\+216|note/i);
};

describe("booking-confirmed (patient)", () => {
  it("gives the time in the practice's zone and links to the patient's appointments", async () => {
    const { email } = await deliver("booking-confirmed", TUNIS);
    const sent = await message(email);
    expect(sent.Subject).toBe(`Your appointment is booked: ${SHOWN}`);
    expect(sent.Text).toContain(`Your appointment is booked for ${SHOWN}.`);
    expect(sent.Text).toContain(PATIENT_PAGE);
    expect(sent.HTML).toContain(`href="${PATIENT_PAGE}"`);
    expectNothingClinical(sent.Text);
  });

  it("is skipped for an address that is not confirmed (C57)", async () => {
    const { email, id } = await deliver("booking-confirmed", TUNIS, false);
    expect(await Emails.findById(id).lean()).toMatchObject({
      status: "skipped",
      lastError: SKIP_CODES.ADDRESS_NOT_CONFIRMED,
    });
    expect(await messagesTo(email)).toHaveLength(0);
  });
});

describe("booking-received (doctor)", () => {
  it("names the patient, escaped, and links to the dashboard's online bookings", async () => {
    const { email } = await deliver("booking-received", { ...TUNIS, patientName: "Leila <b>Ben</b> Salah" });
    const sent = await message(email);
    expect(sent.Subject).toBe(`New online booking: ${SHOWN}`);
    expect(sent.Text).toContain(`Leila <b>Ben</b> Salah booked an appointment with you online for ${SHOWN}.`);
    expect(sent.HTML).toContain("Leila &lt;b&gt;Ben&lt;/b&gt; Salah");
    expect(sent.HTML).not.toContain("<b>Ben</b>");
    expect(sent.HTML).toContain(`href="${PRACTICE_PAGE}"`);
    expectNothingClinical(sent.Text);
  });
});

describe("booking-cancelled (patient)", () => {
  it("says the patient cancelled", async () => {
    const { email } = await deliver("booking-cancelled", { ...TUNIS, cancelledBy: "patient" });
    const sent = await message(email);
    expect(sent.Subject).toBe(`Appointment cancelled: ${SHOWN}`);
    expect(sent.Text).toContain(`You cancelled your appointment on ${SHOWN}.`);
    expect(sent.Text).toContain(PATIENT_PAGE);
  });

  it("says the practice cancelled", async () => {
    const { email } = await deliver("booking-cancelled", { ...TUNIS, cancelledBy: "practice" });
    const sent = await message(email);
    expect(sent.Text).toContain(`The practice cancelled your appointment on ${SHOWN}.`);
    expect(sent.Text).toContain("call the practice");
  });
});

describe("booking-cancelled-by-patient (doctor)", () => {
  it("names the patient and the freed time", async () => {
    const { email } = await deliver("booking-cancelled-by-patient", { ...TUNIS, patientName: "Leila Ben Salah" });
    const sent = await message(email);
    expect(sent.Subject).toBe(`Online booking cancelled: ${SHOWN}`);
    expect(sent.Text).toContain(`Leila Ben Salah cancelled their online booking of ${SHOWN}.`);
    expect(sent.HTML).toContain(`href="${PRACTICE_PAGE}"`);
  });
});

describe("booking-moved (patient)", () => {
  it("gives the new time", async () => {
    const { email } = await deliver("booking-moved", TUNIS);
    const sent = await message(email);
    expect(sent.Subject).toBe(`Your appointment was moved to ${SHOWN}`);
    expect(sent.Text).toContain(`Its new time is ${SHOWN}.`);
  });
});

describe("appointment-reminder (patient)", () => {
  it("reminds of the time in the practice's zone", async () => {
    const { email } = await deliver("appointment-reminder", {
      startsAt: "2026-10-25T01:30:00.000Z",
      timeZone: "Europe/Berlin",
    });
    const sent = await message(email);
    expect(sent.Subject).toBe(
      "Reminder: your appointment on Sunday 25 October 2026 at 02:30 (Europe/Berlin time, GMT+1)"
    );
    expect(sent.Text).toContain(PATIENT_PAGE);
  });
});

const NAMES = { doctorName: "Dr. Amira Ben Salah", practiceName: "Clinique du Lac" };

describe("the doctor's and the practice's names in the patient's emails", () => {
  it.each([
    ["both", NAMES, " with Dr. Amira Ben Salah at Clinique du Lac"],
    ["the doctor's only", { doctorName: NAMES.doctorName }, " with Dr. Amira Ben Salah"],
    ["the practice's only", { practiceName: NAMES.practiceName }, " at Clinique du Lac"],
    ["none", {}, ""],
  ])("read naturally with %s", async (_case, names, part) => {
    const { email } = await deliver("booking-confirmed", { ...TUNIS, ...names });
    const sent = await message(email);
    expect(sent.Subject).toBe(`Your appointment${part} is booked: ${SHOWN}`);
    expect(sent.Text).toContain(`Your appointment${part} is booked for ${SHOWN}.`);
  });

  it.each([
    ["booking-cancelled", { cancelledBy: "practice" }, `The practice cancelled your appointment with Dr. Amira Ben Salah at Clinique du Lac on ${SHOWN}.`],
    ["booking-moved", {}, "The practice moved your appointment with Dr. Amira Ben Salah at Clinique du Lac. Its new time is"],
    ["appointment-reminder", {}, `A reminder of your appointment with Dr. Amira Ben Salah at Clinique du Lac on ${SHOWN}.`],
  ])("are in %s", async (template, extra, sentence) => {
    const { email } = await deliver(template, { ...TUNIS, ...extra, ...NAMES });
    expect((await message(email)).Text).toContain(sentence);
  });

  it("are escaped in HTML", async () => {
    const { email } = await deliver("booking-confirmed", {
      ...TUNIS,
      doctorName: "Dr. <i>Amira</i>",
      practiceName: "Lac & Co",
    });
    const sent = await message(email);
    // The names are rows of the detail list (With, Where), each escaped on its own.
    expect(sent.HTML).toContain("Dr. &lt;i&gt;Amira&lt;/i&gt;");
    expect(sent.HTML).toContain("Lac &amp; Co");
    expect(sent.HTML).not.toContain("<i>Amira</i>");
  });

  it.each([
    ["a line break", { doctorName: "Dr. Amira\r\nBcc: x@example.test" }],
    ["a control character", { practiceName: "Clinique\u0007" }],
    ["an empty name", { practiceName: "" }],
    ["a name too long", { practiceName: "x".repeat(121) }],
    ["a number", { doctorName: 7 }],
  ])("refuse %s", async (_case, names) => {
    expect((await queue("booking-confirmed", "0".repeat(24), { ...TUNIS, ...names })).status).toBe(422);
  });

  it("are not taken by the doctor's emails", async () => {
    const response = await queue("booking-received", "0".repeat(24), { ...TUNIS, patientName: "Leila", ...NAMES });
    expect(response.status).toBe(422);
  });
});

describe("the data at queueing", () => {
  it.each([
    ["booking-confirmed", { ...TUNIS, price: 40 }],
    ["booking-confirmed", { ...TUNIS, actName: "Extraction" }],
    ["booking-received", { ...TUNIS, patientName: "Leila", phoneNumber: "+216 98 765 432" }],
    ["booking-received", { ...TUNIS }],
    ["booking-cancelled", { ...TUNIS, cancelledBy: "admin" }],
    ["appointment-reminder", { startsAt: STARTS_AT, timeZone: "Mars/Base" }],
    ["appointment-reminder", { startsAt: "2026-12-02 10:30", timeZone: "Africa/Tunis" }],
    ["booking-moved", { ...TUNIS, notes: "x" }],
  ])("refuses %s with %j", async (template, data) => {
    const response = await queue(template, "0".repeat(24), data);
    expect(response.status).toBe(422);
  });

  it("goes to a confirmed address for every booking template (C57)", async () => {
    const { PRODUCTION_TEMPLATES } = await import("./index");
    const booking = PRODUCTION_TEMPLATES.filter((template) => /^(booking|appointment)-/.test(template.name));
    expect(booking.map((template) => template.name).sort()).toEqual([
      "appointment-reminder",
      "booking-cancelled",
      "booking-cancelled-by-patient",
      "booking-confirmed",
      "booking-moved",
      "booking-received",
    ]);
    for (const template of booking) expect(template.recipient ?? "confirmed").toBe("confirmed");
  });
});
