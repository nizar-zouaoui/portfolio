/**
 * The email a link sends (email step 5, C56, C57): when a practice links an
 * account to a patient record, the account gets one email naming the
 * practice (from the practices API, left out when that fails), and nothing
 * from the record. A repeat, a refused link or a race lost sends nothing
 * more; the link never fails or waits because of the email; two practices
 * never get each other's names. The SDK's queueEmail is a recorder
 * (test/setup) and the practices API an answer by URL (test/httpJsonStub).
 */
import { doctorRole, userRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { queueEmail, QueueEmailError } from "@nizar-repo/notifications-sdk";
import { bearer, fakeObjectId, tokenForRole, tokenInPractice } from "@nizar-repo/route-protection/testing";
import MedicalHistories from "models/medical-histories";
import { Types } from "mongoose";
import { app, BASE, createAct, createMedicalHistory, newDoctorId, request, unique, useTestDatabase } from "test/helpers";
import { httpStub } from "test/httpJsonStub";
import { describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";
import { formatLocalDate, localDateOf, parseLocalDate } from "helpers/slots";

useTestDatabase();
vi.setConfig({ testTimeout: 20_000 });

const TZ = "Africa/Tunis";
const today = () => parseLocalDate(localDateOf(new Date(), TZ))!;
const at = (time: string, offset = 2) => `${formatLocalDate(today() + offset)}T${time}:00.000Z`;
const everyDay = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: "09:00", endTime: "11:00" }));
const PATIENT = { fullName: "Amira Ben Salah", birthDate: "1990-04-17", phoneNumber: "+216 71 123 456" };

type Practice = { id: string; doctor: string; act: string; header: string; name: string };

/** A practice with a doctor taking online bookings; its name is what the practices API answers for it. */
const newPractice = async (name = `Clinique ${unique()}`): Promise<Practice> => {
  const id = new Types.ObjectId().toString();
  const doctor = newDoctorId();
  const header = bearer(
    tokenInPractice(doctorRole, id, { userId: doctor, email: `doctor-${unique()}@example.test`, emailConfirmed: true })
  );
  await request(app).put(`${BASE}/booking-settings`).set("Authorization", header).send({
    timezone: TZ,
    slotMinutes: 30,
    horizonDays: 60,
    minNoticeMinutes: 0,
    cancellationDeadlineHours: 24,
    onlineBookingEnabled: true,
  });
  await request(app).put(`${BASE}/availability/mine`).set("Authorization", header).send({ rules: everyDay });
  const act = (
    await createAct({ practiceId: id, bookableOnline: true, durationMinutes: 30, price: 45, name: `Check-up ${unique()}` })
  )._id.toString();
  return { id, doctor, act, header, name };
};
const newAccount = () => {
  const userId = fakeObjectId();
  const email = `patient-${unique()}@example.test`;
  return { userId, email, auth: bearer(tokenForRole(userRole, { userId, email, emailConfirmed: true })) };
};
type Account = ReturnType<typeof newAccount>;

/** The practices API answers with the name of the practice whose id is in the URL. */
const namesByPractice = (practices: Practice[]) => {
  httpStub.respond = (url) => {
    const match = /\/practices\/([0-9a-f]{24})\/email-details/.exec(url);
    if (!match) return undefined;
    const practice = practices.find((entry) => entry.id === match[1]);
    return practice ? { status: 200, body: { practiceName: practice.name } } : { status: 404, body: {} };
  };
};

const book = async (account: Account, practice: Practice, startsAt: string) => {
  const response = await request(app)
    .post(`${BASE}/bookings`)
    .set("Authorization", account.auth)
    .send({ doctorId: practice.doctor, actId: practice.act, startsAt, patient: PATIENT });
  expect(response.status).toBe(201);
  return response.body.id as string;
};
const link = (practice: Practice, bookingId: string, medicalHistoryId: string, header = practice.header) =>
  request(app).post(`${BASE}/appointments/${bookingId}/link`).set("Authorization", header).send({ medicalHistoryId });
const unlinkByPractice = (practice: Practice, historyId: string) =>
  request(app).delete(`${BASE}/medical-histories/${historyId}/link`).set("Authorization", practice.header);

/** An online booking of a new account, and a record of the practice to link it to. */
const bookingAndRecord = async (practice: Practice, startsAt = at("08:00")) => {
  const account = newAccount();
  const bookingId = await book(account, practice, startsAt);
  const historyId = (await createMedicalHistory(practice.id))._id.toString();
  return { account, bookingId, historyId };
};

const queued = () => vi.mocked(queueEmail).mock.calls;
const queuedBy = async (count: number) => {
  await vi.waitFor(() => expect(queued()).toHaveLength(count));
  return queued();
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

describe("the account-linked email", () => {
  it("queues one email to the linked account, naming the practice, with a key built from the link", async () => {
    const practice = await newPractice("Clinique du Lac");
    namesByPractice([practice]);
    const { account, bookingId, historyId } = await bookingAndRecord(practice);

    expect((await link(practice, bookingId, historyId)).status).toBe(200);

    const history = (await MedicalHistories.findById(historyId).lean())!;
    const calls = await queuedBy(1);
    expect(calls).toEqual([
      [
        "medical-histories",
        {
          template: "account-linked",
          to: { userId: account.userId },
          data: { practiceName: "Clinique du Lac" },
          idempotencyKey: `account-linked:${historyId}:${account.userId}:${history.linkedAt!.getTime()}`,
        },
      ],
    ]);
    // The lookup asked for the history's own practice, with no doctor.
    const lookup = httpStub.calls.find((call) => call.url.includes("/email-details"))!;
    expect(lookup.url).toContain(`/practices/${practice.id}/email-details`);
    expect(lookup.url).not.toContain("doctorId");
  });

  it("holds nothing from the patient record: no name, birth date, phone number or email", async () => {
    const practice = await newPractice("Clinique du Lac");
    namesByPractice([practice]);
    const { account, bookingId, historyId } = await bookingAndRecord(practice);
    await link(practice, bookingId, historyId);

    const serialized = JSON.stringify(await queuedBy(1));

    for (const secret of [PATIENT.fullName, "Amira", PATIENT.birthDate, PATIENT.phoneNumber, account.email, practice.doctor]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it("queues nothing more when the link is repeated, also by another member of the practice", async () => {
    const practice = await newPractice();
    namesByPractice([practice]);
    const { bookingId, historyId } = await bookingAndRecord(practice);
    await link(practice, bookingId, historyId);
    await queuedBy(1);

    const other = bearer(tokenInPractice(doctorRole, practice.id, { userId: newDoctorId(), emailConfirmed: true }));
    expect((await link(practice, bookingId, historyId)).status).toBe(200);
    expect((await link(practice, bookingId, historyId, other)).status).toBe(200);
    await settle();

    expect(queued()).toHaveLength(1);
  });

  it("queues exactly one email when the same link is made at the same time", async () => {
    const practice = await newPractice();
    namesByPractice([practice]);
    const { bookingId, historyId } = await bookingAndRecord(practice);

    const responses = await Promise.all([
      link(practice, bookingId, historyId),
      link(practice, bookingId, historyId),
      link(practice, bookingId, historyId),
    ]);
    await settle();

    expect(responses.map((response) => response.status)).toEqual([200, 200, 200]);
    expect(queued()).toHaveLength(1);
  });

  it("queues another, under another key, for a link made again after it was removed", async () => {
    const practice = await newPractice();
    namesByPractice([practice]);
    const { bookingId, historyId } = await bookingAndRecord(practice);
    await link(practice, bookingId, historyId);
    await queuedBy(1);
    // The link time is the moment of the write; keep the two apart in time.
    await new Promise((resolve) => setTimeout(resolve, 5));

    expect((await unlinkByPractice(practice, historyId)).status).toBe(200);
    await settle();
    expect(queued()).toHaveLength(1);
    expect((await link(practice, bookingId, historyId)).status).toBe(200);

    const calls = await queuedBy(2);
    expect(calls[1][1].idempotencyKey).not.toBe(calls[0][1].idempotencyKey);
  });

  it("queues nothing for a refused link", async () => {
    const practice = await newPractice();
    namesByPractice([practice]);
    const first = await bookingAndRecord(practice);
    const second = await bookingAndRecord(practice, at("09:00"));
    await link(practice, first.bookingId, first.historyId);
    await queuedBy(1);

    // The record is linked to another account; the account is not confirmed; the booking is unknown.
    expect((await link(practice, second.bookingId, first.historyId)).status).toBe(409);
    httpStub.respond = (url) => (url.includes("/email-details") ? undefined : { status: 200, body: { emailConfirmed: false } });
    expect((await link(practice, second.bookingId, second.historyId)).status).toBe(409);
    expect((await link(practice, fakeObjectId(), second.historyId)).status).toBe(404);
    await settle();

    expect(queued()).toHaveLength(1);
  });

  it("goes without the practice's name when the practices API cannot give it", async () => {
    const practice = await newPractice("Clinique du Lac");
    httpStub.respond = (url) => (url.includes("/email-details") ? { status: 503, body: "<html>down</html>" } : undefined);
    const { account, bookingId, historyId } = await bookingAndRecord(practice);

    expect((await link(practice, bookingId, historyId)).status).toBe(200);

    const [call] = await queuedBy(1);
    expect(call[1]).toMatchObject({ template: "account-linked", to: { userId: account.userId }, data: {} });
  });

  it("never gives one practice's name to another practice's link, for two practices side by side", async () => {
    const tunis = await newPractice("Clinique Tunis");
    const berlin = await newPractice("Praxis Berlin");
    namesByPractice([tunis, berlin]);
    const inTunis = await bookingAndRecord(tunis);
    const inBerlin = await bookingAndRecord(berlin);

    await Promise.all([
      link(tunis, inTunis.bookingId, inTunis.historyId),
      link(berlin, inBerlin.bookingId, inBerlin.historyId),
    ]);

    const calls = await queuedBy(2);
    const byUser = new Map(calls.map(([, body]) => [body.to.userId, body]));
    expect(byUser.get(inTunis.account.userId)!.data).toEqual({ practiceName: "Clinique Tunis" });
    expect(byUser.get(inBerlin.account.userId)!.data).toEqual({ practiceName: "Praxis Berlin" });
    const lookups = httpStub.calls.filter((call) => call.url.includes("/email-details")).map((call) => call.url);
    expect(lookups.some((url) => url.includes(tunis.id))).toBe(true);
    expect(lookups.some((url) => url.includes(berlin.id))).toBe(true);
  });
});

describe("a notifications API or a practices API that is down", () => {
  it("does not fail the link when the notifications API refuses or cannot be reached, and logs no personal data", async () => {
    const errors = vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const practice = await newPractice("Clinique du Lac");
    namesByPractice([practice]);
    const first = await bookingAndRecord(practice);
    const second = await bookingAndRecord(practice, at("09:00"));
    vi.mocked(queueEmail).mockRejectedValueOnce(new QueueEmailError(503, "Request failed with status code 503"));
    vi.mocked(queueEmail).mockRejectedValueOnce(new QueueEmailError(undefined, "connect ECONNREFUSED"));

    expect((await link(practice, first.bookingId, first.historyId)).status).toBe(200);
    expect((await link(practice, second.bookingId, second.historyId)).status).toBe(200);
    await vi.waitFor(() => expect(errors).toHaveBeenCalledTimes(2));

    const logged = errors.mock.calls.map((call) => String(call[0]));
    expect(logged[0]).toContain("(503)");
    expect(logged[1]).toContain("(no answer)");
    for (const line of logged) {
      expect(line).not.toContain(first.account.email);
      expect(line).not.toContain(PATIENT.fullName);
      expect(line).not.toContain("Clinique du Lac");
    }
    expect((await MedicalHistories.findById(first.historyId).lean())!.linkedUserId).toBe(first.account.userId);
    errors.mockRestore();
  });

  it("does not wait for a notifications API that never answers", async () => {
    const practice = await newPractice();
    namesByPractice([practice]);
    const { bookingId, historyId } = await bookingAndRecord(practice);
    vi.mocked(queueEmail).mockImplementationOnce(() => new Promise(() => undefined));
    const started = Date.now();

    const response = await link(practice, bookingId, historyId);

    expect(response.status).toBe(200);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  it("does not wait for a practices API that never answers", async () => {
    const practice = await newPractice();
    httpStub.respond = (url) => (url.includes("/email-details") ? new Promise(() => undefined) : undefined);
    const { bookingId, historyId } = await bookingAndRecord(practice);
    const started = Date.now();

    const response = await link(practice, bookingId, historyId);

    expect(response.status).toBe(200);
    expect(Date.now() - started).toBeLessThan(2_000);
    await settle();
    expect(queued()).toHaveLength(0);
  });
});
