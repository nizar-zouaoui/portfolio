/**
 * The booking emails (email step 4, criteria C54, C55, C57) against the test
 * database: the marks every event writes in its own write, and the job that
 * hands them to the notifications API (a recorder here: no test reaches a
 * real one), with an injected clock for the timing rules.
 */
import { userRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { APPOINTMENT_NOTICE } from "@nizar-repo/medical-histories-types";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import type { QueueEmailBody, TemplateData } from "@nizar-repo/notifications-sdk/contract";
import { bearer, fakeObjectId, tokenForRole } from "@nizar-repo/route-protection/testing";
import { BookingEmailsConfig } from "config";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { Types } from "mongoose";
import {
  app,
  asDoctor,
  BASE,
  createAct,
  createMedicalHistory,
  newAppointment,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { formatLocalDate, localDateOf, parseLocalDate } from "helpers/slots";

import { setActiveBookingEmailsJob } from "./active";
import { BOOKING_EMAIL_TEMPLATES, createBookingEmailsJob, QueueBookingEmail } from "./index";

useTestDatabase();
vi.setConfig({ testTimeout: 20_000 });

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const TZ = "Africa/Tunis";

const CONFIG: BookingEmailsConfig = {
  reminderHoursBefore: 24,
  pollIntervalMs: 60_000,
  retryBaseDelayMs: 1_000,
  retryMaxDelayMs: 4_000,
  leaseMs: 30_000,
};

type Sent = QueueEmailBody<TemplateData>;

/** A notifications API stand-in: records what is queued; `down` makes it refuse. */
const notificationsApi = () => {
  const sent: Sent[] = [];
  const api = {
    sent,
    down: false,
    queue: (async (body) => {
      if (api.down) throw new Error("The notifications API could not be reached");
      sent.push(body);
      return { id: fakeObjectId() };
    }) as QueueBookingEmail,
    keys: () => sent.map((body) => body.idempotencyKey),
  };
  return api;
};

/** The job's clock: the real time unless a test sets it. */
let clock: Date | undefined;
const now = () => clock ?? new Date();
const job = (api: ReturnType<typeof notificationsApi>, jobId?: string) =>
  createBookingEmailsJob({ config: CONFIG, queue: api.queue, now, jobId });

// ------------------------------------------------------------ the practice --

const today = (timeZone = TZ) => parseLocalDate(localDateOf(new Date(), timeZone))!;
/** "YYYY-MM-DDTHH:mm:00.000Z", `offset` local days ahead in Tunis (UTC+1 all year). */
const at = (time: string, offset = 2) => `${formatLocalDate(today() + offset)}T${time}:00.000Z`;
const everyDay = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: "09:00", endTime: "12:00" }));

type Practice = { id: string; doctor: string; act: string; timezone: string };

const newPractice = async (timezone = TZ): Promise<Practice> => {
  const id = new Types.ObjectId().toString();
  const doctor = fakeObjectId();
  const header = asDoctor(doctor, id);
  expect(
    (
      await request(app).put(`${BASE}/booking-settings`).set("Authorization", header).send({
        timezone,
        horizonDays: 60,
        minNoticeMinutes: 0,
        cancellationDeadlineHours: 24,
        onlineBookingEnabled: true,
      })
    ).status
  ).toBe(200);
  expect(
    (await request(app).put(`${BASE}/availability/mine`).set("Authorization", header).send({ rules: everyDay }))
      .status
  ).toBe(200);
  const act = await createAct({ practiceId: id, bookableOnline: true, durationMinutes: 30, price: 45 });
  return { id, doctor, act: act._id.toString(), timezone };
};

const newPatient = () => {
  const userId = fakeObjectId();
  const email = `patient-${unique()}@example.test`;
  return { userId, email, auth: bearer(tokenForRole(userRole, { userId, email, emailConfirmed: true })) };
};
type Patient = ReturnType<typeof newPatient>;

const book = async (practice: Practice, patient: Patient, startsAt = at("08:00"), fullName = "Amira Ben Salah") => {
  const response = await request(app)
    .post(`${BASE}/bookings`)
    .set("Authorization", patient.auth)
    .send({
      doctorId: practice.doctor,
      actId: practice.act,
      startsAt,
      patient: { fullName, birthDate: "1990-04-17", phoneNumber: "+216 71 123 456" },
      patientNote: "Tooth ache",
    });
  expect(response.status).toBe(201);
  return response.body.id as string;
};
const patientCancels = (patient: Patient, id: string) =>
  request(app).post(`${BASE}/bookings/${id}/cancel`).set("Authorization", patient.auth);
const practiceChanges = (practice: Practice, id: string, body: Record<string, unknown>) =>
  request(app).patch(`${BASE}/appointments/${id}`).set("Authorization", asDoctor(practice.doctor, practice.id)).send(body);
/** An appointment the practice makes on a medical history, through the route. */
const practiceMakes = async (practice: Practice, medicalHistoryId: string, startsAt: string) => {
  const response = await request(app)
    .post(`${BASE}/appointments/${medicalHistoryId}`)
    .set("Authorization", asDoctor(practice.doctor, practice.id))
    .send(newAppointment([practice.act], { startsAt }));
  expect(response.status).toBe(201);
  const stored = await Appointments.findOne({ medicalHistoryId, startsAt: new Date(startsAt) }).lean();
  return stored!._id.toString();
};

const mailOf = async (id: string) => (await Appointments.findById(id).select("+mail").lean())?.mail;

let practice: Practice;

// What the spies on Appointments saw, read for what the tests assert.
type Operators = Record<string, Record<string, unknown>>;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
/** An update document made of operators ($set, $addToSet...), each with its fields. */
const operatorsOf = (update: unknown): Operators => {
  if (!isRecord(update)) throw new Error("expected an update document");
  const operators: Operators = {};
  for (const [name, fields] of Object.entries(update)) {
    if (!isRecord(fields)) throw new Error(`expected the fields of ${name}`);
    operators[name] = fields;
  }
  return operators;
};
/** An aggregation-pipeline update: a list of stages, each made of operators. */
const stagesOf = (update: unknown): Operators[] => {
  if (!Array.isArray(update)) throw new Error("expected an update pipeline");
  return update.map(operatorsOf);
};
/** The status and the owed notices of the appointment that was inserted. */
const insertedOf = (document: unknown) => {
  if (!isRecord(document) || !isRecord(document.mail) || !Array.isArray(document.mail.owed))
    throw new Error("expected an appointment with its owed notices");
  const owed: unknown[] = document.mail.owed;
  return { status: document.status, owed };
};
/** The update argument of the last call of a spy on findOneAndUpdate. */
const lastUpdateOf = (spy: { mock: { calls: { 1?: unknown }[] } }) => {
  const call = spy.mock.calls.at(-1);
  if (!call) throw new Error("findOneAndUpdate was not called");
  return call[1];
};

beforeEach(async () => {
  clock = undefined;
  practice = await newPractice();
});
afterEach(async () => {
  setActiveBookingEmailsJob(undefined);
  vi.restoreAllMocks();
  await Appointments.deleteMany({});
});

// ------------------------------------------------------------------ marks --

describe("each event marks its notices in its own write", () => {
  it("a booking: the patient's confirmation and the doctor's notice, in the insert, due once the booking is final", async () => {
    const create = vi.spyOn(Appointments, "create");
    const patient = newPatient();

    const id = await book(practice, patient);

    expect(create).toHaveBeenCalledTimes(1);
    const inserted = insertedOf(create.mock.calls[0][0]);
    expect(inserted.status).toBe(APPOINTMENT_STATUS.BOOKED);
    expect(inserted.owed).toEqual([APPOINTMENT_NOTICE.BOOKED_PATIENT, APPOINTMENT_NOTICE.BOOKED_DOCTOR]);
    const mail = await mailOf(id);
    expect(mail).toMatchObject({ owed: ["booked-patient", "booked-doctor"], version: 1 });
    expect(mail?.dueAt!.getTime()).toBeLessThanOrEqual(Date.now());
    expect(mail).not.toHaveProperty("reminderFor");
  });

  it("the patient's cancellation after the booking notices went out: both cancellation notices, in the same update as the status", async () => {
    const patient = newPatient();
    const id = await book(practice, patient);
    await job(notificationsApi()).runOnce();
    expect((await mailOf(id))?.owed).toBeUndefined();
    const update = vi.spyOn(Appointments, "findOneAndUpdate");

    expect((await patientCancels(patient, id)).status).toBe(200);

    expect(update).toHaveBeenCalledTimes(1);
    // One aggregation-pipeline update: the status and the marks together.
    const stages = stagesOf(lastUpdateOf(update));
    expect(stages).toHaveLength(1);
    expect(stages[0].$set.status).toBe(APPOINTMENT_STATUS.CANCELLED);
    expect(stages[0].$set).toHaveProperty("mail.owed");
    const mail = await mailOf(id);
    expect([...(mail?.owed ?? [])].sort()).toEqual(["cancelled-doctor", "cancelled-patient"]);
    expect(mail?.version).toBe(2);
    expect(mail?.dueAt).toBeInstanceOf(Date);
  });

  it("the patient's cancellation while the doctor's new-booking notice is still owed: the doctor is owed nothing", async () => {
    const patient = newPatient();
    const id = await book(practice, patient);

    expect((await patientCancels(patient, id)).status).toBe(200);

    const mail = await mailOf(id);
    expect([...(mail?.owed ?? [])].sort()).toEqual(["booked-patient", "cancelled-patient"]);
    expect(mail?.version).toBe(2);
    expect(mail?.dueAt).toBeInstanceOf(Date);
    expect((await Appointments.findById(id).lean())).toMatchObject({
      status: APPOINTMENT_STATUS.CANCELLED,
      cancelledBy: "PATIENT",
    });
  });

  it("the patient's cancellation while the job holds the appointment: the doctor may be sending the new-booking notice, so the cancellation notice is owed too", async () => {
    const patient = newPatient();
    const id = await book(practice, patient);
    await Appointments.updateOne(
      { _id: id },
      { $set: { "mail.leaseOwner": "someone-else", "mail.leaseUntil": new Date(Date.now() + 60_000) } }
    );

    expect((await patientCancels(patient, id)).status).toBe(200);

    expect([...((await mailOf(id))?.owed ?? [])].sort()).toEqual([
      "booked-doctor",
      "booked-patient",
      "cancelled-doctor",
      "cancelled-patient",
    ]);
  });

  it("the practice's cancellation: the patient's email only, in the same update", async () => {
    const id = await book(practice, newPatient());
    const update = vi.spyOn(Appointments, "findOneAndUpdate");

    expect((await practiceChanges(practice, id, { status: APPOINTMENT_STATUS.CANCELLED })).status).toBe(200);

    const operators = operatorsOf(lastUpdateOf(update));
    expect(operators.$set.status).toBe(APPOINTMENT_STATUS.CANCELLED);
    expect(operators.$addToSet["mail.owed"]).toEqual({ $each: ["cancelled-patient"] });
    expect((await mailOf(id))?.owed).not.toContain("cancelled-doctor");
  });

  it("the practice's move: the new time for the patient, in the same update as the start", async () => {
    const id = await book(practice, newPatient());
    const update = vi.spyOn(Appointments, "findOneAndUpdate");

    expect((await practiceChanges(practice, id, { startsAt: at("10:00") })).status).toBe(200);

    const operators = operatorsOf(lastUpdateOf(update));
    expect(operators.$set.startsAt).toEqual(new Date(at("10:00")));
    expect(operators.$addToSet["mail.owed"]).toEqual({ $each: ["moved-patient"] });
  });

  it("other changes by the practice make nothing owed", async () => {
    const id = await book(practice, newPatient());
    await Appointments.updateOne({ _id: id }, { $unset: { "mail.owed": "", "mail.dueAt": "" } });

    expect((await practiceChanges(practice, id, { notes: "Bring the X-ray" })).status).toBe(200);
    expect((await practiceChanges(practice, id, { startsAt: at("08:00") })).status).toBe(200);

    const mail = await mailOf(id);
    expect(mail?.owed ?? []).toEqual([]);
    expect(mail).not.toHaveProperty("dueAt");
  });

  it("an appointment the practice makes owes nothing; made inside the reminder window, its reminder is handled", async () => {
    const history = await createMedicalHistory(practice.id);
    const far = await practiceMakes(practice, history._id.toString(), at("09:00", 3));
    const near = await practiceMakes(practice, history._id.toString(), new Date(Date.now() + 2 * HOUR).toISOString());

    expect(await mailOf(far)).toEqual({ version: 1 });
    expect(await mailOf(near)).toMatchObject({ version: 1 });
    expect((await mailOf(near))?.reminderFor?.getTime()).toBeGreaterThan(Date.now());
    expect((await mailOf(near))?.owed ?? []).toEqual([]);
  });

  it("never answers the mail state to the practice or the patient", async () => {
    const patient = newPatient();
    const id = await book(practice, patient);
    const header = asDoctor(practice.doctor, practice.id);
    const one = await request(app).get(`${BASE}/appointments/${id}`).set("Authorization", header);
    const online = await request(app).get(`${BASE}/appointments/online`).set("Authorization", header);
    const mine = await request(app).get(`${BASE}/bookings/mine`).set("Authorization", patient.auth);
    for (const response of [one, online, mine]) {
      expect(response.status).toBe(200);
      expect(JSON.stringify(response.body)).not.toMatch(/"mail"|owed|lease/);
    }
  });
});

// -------------------------------------------------------------- the job --

describe("the job", () => {
  it("queues the confirmation and the doctor's notice once, with deterministic keys and the practice's time zone", async () => {
    const api = notificationsApi();
    const patient = newPatient();
    const id = await book(practice, patient, at("08:00"), "Leila Trabelsi");

    expect(await job(api).runOnce()).toBe(1);
    expect(await job(api).runOnce()).toBe(0);

    expect(api.sent).toEqual([
      {
        template: BOOKING_EMAIL_TEMPLATES.BOOKED_PATIENT,
        to: { userId: patient.userId },
        data: { startsAt: at("08:00"), timeZone: TZ },
        idempotencyKey: `booked-patient:${id}`,
        notAfter: at("08:00"),
      },
      {
        template: BOOKING_EMAIL_TEMPLATES.BOOKED_DOCTOR,
        to: { userId: practice.doctor },
        data: { startsAt: at("08:00"), timeZone: TZ, patientName: "Leila Trabelsi" },
        idempotencyKey: `booked-doctor:${id}`,
        notAfter: at("08:00"),
      },
    ]);
    const mail = await mailOf(id);
    expect(mail).not.toHaveProperty("owed");
    expect(mail).not.toHaveProperty("dueAt");
    expect(mail).not.toHaveProperty("leaseOwner");
  });

  it("never sends the act, the price, the note or the phone number", async () => {
    const api = notificationsApi();
    await book(practice, newPatient());
    await job(api).runOnce();
    expect(api.sent).toHaveLength(2);
    // Only the data is checked, field by field: the ids and times around it
    // are random and may hold any digits (a "45" in an appointment id).
    const allowed = ["startsAt", "timeZone", "patientName", "doctorName", "practiceName"];
    for (const { data } of api.sent) {
      expect(Object.keys(data).filter((key) => !allowed.includes(key))).toEqual([]);
      const values = Object.entries(data)
        .filter(([key]) => key !== "startsAt")
        .map(([, value]) => String(value))
        .join("\n");
      // The price, the note, the phone number and the birth date of the booking.
      expect(values).not.toMatch(/45|Tooth|ache|\+216|71 123|1990/i);
    }
  });

  it("holds a new booking's notices while the booking is not final", async () => {
    const api = notificationsApi();
    const id = await book(practice, newPatient());
    // As the insert leaves it, before the hold is lifted.
    await Appointments.updateOne({ _id: id }, { $set: { "mail.dueAt": new Date(Date.now() + 30_000) } });

    expect(await job(api).runOnce()).toBe(0);
    clock = new Date(Date.now() + 31_000);
    expect(await job(api).runOnce()).toBe(1);
    expect(api.sent).toHaveLength(2);
  });

  it("sends both cancellation notices after a patient's cancellation that follows the booking notices", async () => {
    const api = notificationsApi();
    const patient = newPatient();
    const id = await book(practice, patient);
    await job(api).runOnce();
    expect(api.sent.map((body) => body.template).sort()).toEqual(["booking-confirmed", "booking-received"]);
    await patientCancels(patient, id);
    const cancelledAt = (await Appointments.findById(id).lean())!.cancelledAt!.toISOString();

    await job(api).runOnce();

    const after = api.sent.slice(2);
    expect(after.map((body) => [body.template, body.to.userId, body.data.cancelledBy]).sort()).toEqual(
      [
        ["booking-cancelled", patient.userId, "patient"],
        ["booking-cancelled-by-patient", practice.doctor, undefined],
      ].sort()
    );
    expect(api.keys().slice(2).sort()).toEqual(
      [`cancelled-patient:${id}:${cancelledAt}`, `cancelled-doctor:${id}:${cancelledAt}`].sort()
    );
    expect((await mailOf(id))?.owed).toBeUndefined();
  });

  it("sends the doctor nothing, neither the booking notice nor the cancellation notice, when the patient cancelled before the booking notice went out", async () => {
    const api = notificationsApi();
    const patient = newPatient();
    const id = await book(practice, patient);
    await patientCancels(patient, id);

    await job(api).runOnce();

    expect(api.sent.map((body) => [body.template, body.to.userId, body.data.cancelledBy])).toEqual([
      ["booking-cancelled", patient.userId, "patient"],
    ]);
    expect(api.sent.some((body) => body.to.userId === practice.doctor)).toBe(false);
    expect((await mailOf(id))?.owed).toBeUndefined();
  });

  it("tells the patient the practice cancelled, and the doctor nothing", async () => {
    const api = notificationsApi();
    const patient = newPatient();
    const id = await book(practice, patient);
    await job(api).runOnce();
    await practiceChanges(practice, id, { status: APPOINTMENT_STATUS.CANCELLED });

    await job(api).runOnce();

    expect(api.sent.slice(2).map((body) => [body.template, body.to.userId, body.data.cancelledBy])).toEqual([
      ["booking-cancelled", patient.userId, "practice"],
    ]);
  });

  it("tells the patient the new time of a moved booking, once per new time", async () => {
    const api = notificationsApi();
    const patient = newPatient();
    const id = await book(practice, patient);
    await job(api).runOnce();

    await practiceChanges(practice, id, { startsAt: at("10:00") });
    await job(api).runOnce();
    await practiceChanges(practice, id, { startsAt: at("11:00") });
    await job(api).runOnce();
    await job(api).runOnce();

    const moved = api.sent.filter((body) => body.template === "booking-moved");
    expect(moved.map((body) => [body.to.userId, body.data.startsAt, body.idempotencyKey])).toEqual([
      [patient.userId, at("10:00"), `moved-patient:${id}:${at("10:00")}`],
      [patient.userId, at("11:00"), `moved-patient:${id}:${at("11:00")}`],
    ]);
  });

  it("sends nothing about an appointment that has begun", async () => {
    const api = notificationsApi();
    const id = await book(practice, newPatient());
    clock = new Date(new Date(at("08:00")).getTime() + MINUTE);

    await job(api).runOnce();

    expect(api.sent).toEqual([]);
    expect((await mailOf(id))?.owed).toBeUndefined();
  });

  it("with two instances racing, queues each notice once", async () => {
    const api = notificationsApi();
    const ids: string[] = [];
    for (const time of ["08:00", "08:30", "09:00", "09:30", "10:00"]) ids.push(await book(practice, newPatient(), at(time)));
    // A slow notifications API widens the race.
    const slow: QueueBookingEmail = async (body) => {
      await new Promise((resolve) => setTimeout(resolve, 5));
      return api.queue(body);
    };
    const one = createBookingEmailsJob({ config: CONFIG, queue: slow, now, jobId: "one" });
    const two = createBookingEmailsJob({ config: CONFIG, queue: slow, now, jobId: "two" });

    await Promise.all([one.runOnce(), two.runOnce(), one.runOnce(), two.runOnce()]);

    expect(api.keys().sort()).toEqual(ids.flatMap((id) => [`booked-doctor:${id}`, `booked-patient:${id}`]).sort());
  });

  it("leaves an appointment under another instance's live lease alone, and takes it once the lease ran out", async () => {
    const api = notificationsApi();
    const id = await book(practice, newPatient());
    clock = new Date();
    await Appointments.updateOne(
      { _id: id },
      { $set: { "mail.leaseOwner": "crashed", "mail.leaseUntil": new Date(clock.getTime() + 10_000) } }
    );

    expect(await job(api).runOnce()).toBe(0);
    clock = new Date(clock.getTime() + 11_000);
    expect(await job(api).runOnce()).toBe(1);
    expect(api.sent).toHaveLength(2);
  });

  it("keeps a notice made owed while it was working, and sends it on the next pass", async () => {
    const api = notificationsApi();
    const id = await book(practice, newPatient());
    let moved = false;
    const queue: QueueBookingEmail = async (body) => {
      if (!moved) {
        moved = true;
        expect((await practiceChanges(practice, id, { startsAt: at("10:00") })).status).toBe(200);
      }
      return api.queue(body);
    };
    const racing = createBookingEmailsJob({ config: CONFIG, queue, now });

    await racing.runOnce();

    // The first round's completion is refused (an event wrote meanwhile), so
    // the pass takes the appointment again: the booking notices are queued a
    // second time under the same keys (the notifications API answers the
    // existing email), and the move's notice is not lost.
    expect((await mailOf(id))?.owed).toBeUndefined();
    expect(api.keys()).toEqual([
      `booked-patient:${id}`,
      `booked-doctor:${id}`,
      `booked-patient:${id}`,
      `booked-doctor:${id}`,
      `moved-patient:${id}:${at("10:00")}`,
    ]);
  });
});

// ------------------------------------------------- a notifications API down --

describe("a notifications API that is down", () => {
  it("never fails a booking, a cancellation or a move, and never makes them wait", async () => {
    const hanging: QueueBookingEmail = () => new Promise(() => undefined);
    const stuck = createBookingEmailsJob({ config: CONFIG, queue: hanging });
    setActiveBookingEmailsJob(stuck);
    stuck.start();
    try {
      const patient = newPatient();
      const id = await book(practice, patient);
      expect((await practiceChanges(practice, id, { startsAt: at("10:00") })).status).toBe(200);
      expect((await patientCancels(patient, id)).status).toBe(200);
    } finally {
      setActiveBookingEmailsJob(undefined);
      // The pass that is waiting on the hanging call is left behind.
      void stuck.stop();
    }
  });

  it("leaves the notices owed, retries later with a growing delay, and sends them once it is back", async () => {
    const api = notificationsApi();
    const id = await book(practice, newPatient());
    api.down = true;
    clock = new Date();

    await job(api).runOnce();
    let mail = await mailOf(id);
    expect(mail).toMatchObject({ owed: ["booked-patient", "booked-doctor"], attempts: 1 });
    expect(mail?.dueAt?.getTime()).toBe(clock!.getTime() + 1_000);
    expect(await job(api).runOnce()).toBe(0);

    clock = new Date(clock!.getTime() + 1_000);
    await job(api).runOnce();
    mail = await mailOf(id);
    expect(mail?.attempts).toBe(2);
    expect(mail?.dueAt?.getTime()).toBe(clock!.getTime() + 2_000);

    api.down = false;
    clock = new Date(clock!.getTime() + 2_000);
    await job(api).runOnce();
    expect(api.keys()).toEqual([`booked-patient:${id}`, `booked-doctor:${id}`]);
    mail = await mailOf(id);
    expect(mail).toMatchObject({ attempts: 0 });
    expect(mail).not.toHaveProperty("owed");
  });

  it("keeps only the notices not yet queued when it fails half way", async () => {
    const api = notificationsApi();
    const id = await book(practice, newPatient());
    let calls = 0;
    const flaky: QueueBookingEmail = async (body) => {
      calls += 1;
      if (calls === 2) throw new Error("down");
      return api.queue(body);
    };
    await createBookingEmailsJob({ config: CONFIG, queue: flaky, now }).runOnce();

    expect(api.keys()).toEqual([`booked-patient:${id}`]);
    expect((await mailOf(id))?.owed).toEqual(["booked-doctor"]);
  });
});

// -------------------------------------------------------------- reminders --

describe("the reminder", () => {
  const START = () => new Date(at("08:00", 3));
  const before = (ms: number) => new Date(START().getTime() - ms);
  const reminders = (api: ReturnType<typeof notificationsApi>) =>
    api.sent.filter((body) => body.template === BOOKING_EMAIL_TEMPLATES.REMINDER);

  /** An online booking three days ahead, its notices already sent. */
  const booked = async (patient = newPatient()) => {
    const id = await book(practice, patient, at("08:00", 3));
    await job(notificationsApi()).runOnce();
    return { id, patient };
  };

  it("goes out once, just inside the window, to the booking account, in the practice's time zone", async () => {
    const { id, patient } = await booked();
    const api = notificationsApi();
    clock = before(24 * HOUR - MINUTE);

    await job(api).runOnce();
    await job(api).runOnce();

    expect(reminders(api)).toEqual([
      {
        template: "appointment-reminder",
        to: { userId: patient.userId },
        data: { startsAt: START().toISOString(), timeZone: TZ },
        idempotencyKey: `reminder:${id}:${START().toISOString()}`,
        notAfter: START().toISOString(),
      },
    ]);
    expect((await mailOf(id))?.reminderFor).toEqual(START());
  });

  it("goes out at exactly 24 hours before", async () => {
    await booked();
    const api = notificationsApi();
    clock = before(24 * HOUR);
    await job(api).runOnce();
    expect(reminders(api)).toHaveLength(1);
  });

  it("does not go out just outside the window", async () => {
    await booked();
    const api = notificationsApi();
    clock = before(24 * HOUR + MINUTE);
    await job(api).runOnce();
    expect(reminders(api)).toEqual([]);
  });

  it("does not go out for a booking made inside the window", async () => {
    const api = notificationsApi();
    const soon = new Date(Date.now() + 3 * HOUR);
    // A free time of the doctor's hours (09:00-12:00 Tunis) is not always
    // within three hours: the appointment is made by the practice instead.
    const history = await createMedicalHistory(practice.id);
    const patient = newPatient();
    await MedicalHistories.updateOne({ _id: history._id }, { $set: { linkedUserId: patient.userId } });
    await practiceMakes(practice, history._id.toString(), soon.toISOString());

    clock = new Date(soon.getTime() - HOUR);
    await job(api).runOnce();
    expect(reminders(api)).toEqual([]);
  });

  it("does not go out once the appointment was cancelled", async () => {
    const { id, patient } = await booked();
    await patientCancels(patient, id);
    const api = notificationsApi();
    clock = before(12 * HOUR);
    await job(api).runOnce();
    expect(reminders(api)).toEqual([]);
  });

  it.each([APPOINTMENT_STATUS.COMPLETED, APPOINTMENT_STATUS.NO_SHOW])(
    "does not go out for an appointment marked %s",
    async (status) => {
      const { id } = await booked();
      await practiceChanges(practice, id, { status });
      const api = notificationsApi();
      clock = before(12 * HOUR);
      await job(api).runOnce();
      expect(reminders(api)).toEqual([]);
    }
  );

  it("does not go out once the appointment has begun", async () => {
    await booked();
    const api = notificationsApi();
    clock = new Date(START().getTime() + MINUTE);
    await job(api).runOnce();
    expect(reminders(api)).toEqual([]);
  });

  it("goes out again for the new time of an appointment moved after the reminder", async () => {
    const { id } = await booked();
    const api = notificationsApi();
    clock = before(20 * HOUR);
    await job(api).runOnce();
    // Moved to the next day, outside the window as seen from the job's clock.
    const later = at("09:00", 4);
    await Appointments.updateOne({ _id: id }, { $set: { startsAt: new Date(later), endsAt: new Date(new Date(later).getTime() + 30 * MINUTE) } });

    await job(api).runOnce();
    expect(reminders(api)).toHaveLength(1);
    clock = new Date(new Date(later).getTime() - 23 * HOUR);
    await job(api).runOnce();

    expect(reminders(api).map((body) => body.idempotencyKey)).toEqual([
      `reminder:${id}:${START().toISOString()}`,
      `reminder:${id}:${later}`,
    ]);
  });

  it("is not sent for a time the practice moved the booking to inside the window (the move email told the patient)", async () => {
    const { id } = await booked();
    const soon = new Date(Date.now() + 5 * HOUR);
    await practiceChanges(practice, id, { startsAt: soon.toISOString() });
    expect((await mailOf(id))?.reminderFor).toEqual(soon);
  });

  it("goes to the account linked to a practice-made appointment's record, and to nobody without a link", async () => {
    const linked = await createMedicalHistory(practice.id);
    const unlinked = await createMedicalHistory(practice.id);
    const patient = newPatient();
    await MedicalHistories.updateOne({ _id: linked._id }, { $set: { linkedUserId: patient.userId } });
    const onLinked = await practiceMakes(practice, linked._id.toString(), at("08:00", 3));
    const onUnlinked = await practiceMakes(practice, unlinked._id.toString(), at("09:00", 3));
    const api = notificationsApi();
    clock = before(12 * HOUR);

    await job(api).runOnce();

    expect(reminders(api).map((body) => [body.to.userId, body.idempotencyKey])).toEqual([
      [patient.userId, `reminder:${onLinked}:${START().toISOString()}`],
    ]);
    // Handled without an email: never looked at again for that start.
    expect((await mailOf(onUnlinked))?.reminderFor).toEqual(new Date(at("09:00", 3)));
    expect(await job(api).runOnce()).toBe(0);
  });

  it("is never sent through a link of another practice", async () => {
    const other = await newPractice();
    const foreign = await createMedicalHistory(other.id);
    const patient = newPatient();
    await MedicalHistories.updateOne({ _id: foreign._id }, { $set: { linkedUserId: patient.userId } });
    const id = await practiceMakes(practice, (await createMedicalHistory(practice.id))._id.toString(), at("08:00", 3));
    // A corrupted record: the appointment points at the other practice's history.
    await Appointments.updateOne({ _id: id }, { $set: { medicalHistoryId: foreign._id.toString() } });
    const api = notificationsApi();
    clock = before(12 * HOUR);

    await job(api).runOnce();

    expect(reminders(api)).toEqual([]);
  });

  it("is tried again later while the notifications API is down, and sent once", async () => {
    const { id } = await booked();
    const api = notificationsApi();
    api.down = true;
    clock = before(12 * HOUR);

    await job(api).runOnce();
    expect((await mailOf(id))?.reminderRetryAt).toEqual(new Date(clock.getTime() + 1_000));
    expect(await job(api).runOnce()).toBe(0);

    api.down = false;
    clock = new Date(clock.getTime() + 1_000);
    await job(api).runOnce();
    await job(api).runOnce();
    expect(reminders(api)).toHaveLength(1);
  });
});

// ---------------------------------------------------- two practices at once --

describe("two practices side by side", () => {
  it("builds every email from its own appointment and its own practice's time zone", async () => {
    const berlin = await newPractice("Europe/Berlin");
    const tunisPatient = newPatient();
    const berlinPatient = newPatient();
    // 09:00 local in each practice: 08:00 UTC in Tunis, 08:00 UTC in Berlin in winter.
    const tunisId = await book(practice, tunisPatient, at("08:00", 3), "Patient Tunis");
    const berlinStart = `${formatLocalDate(today("Europe/Berlin") + 3)}T08:00:00.000Z`;
    const berlinId = await book(berlin, berlinPatient, berlinStart, "Patient Berlin");
    const api = notificationsApi();

    await job(api).runOnce();
    clock = new Date(Math.max(new Date(at("08:00", 3)).getTime(), new Date(berlinStart).getTime()) - 12 * HOUR);
    await job(api).runOnce();

    const ofTunis = api.sent.filter((body) => body.idempotencyKey.includes(tunisId));
    const ofBerlin = api.sent.filter((body) => body.idempotencyKey.includes(berlinId));
    expect(ofTunis).toHaveLength(3);
    expect(ofBerlin).toHaveLength(3);
    for (const body of ofTunis) {
      expect(body.data.timeZone).toBe(TZ);
      expect([tunisPatient.userId, practice.doctor]).toContain(body.to.userId);
      expect(JSON.stringify(body)).not.toMatch(/Berlin|berlin/);
    }
    for (const body of ofBerlin) {
      expect(body.data.timeZone).toBe("Europe/Berlin");
      expect([berlinPatient.userId, berlin.doctor]).toContain(body.to.userId);
      expect(JSON.stringify(body)).not.toContain("Tunis");
    }
  });
});

// ------------------------------------------------------------------ names --

describe("the practice's and the doctor's names", () => {
  type Names = { practiceName?: string; doctorName?: string };
  /** A practices API stand-in: names by practice and doctor, recording who was asked. */
  const directory = (byPractice: Record<string, Names>, { down = false } = {}) => {
    const asked: [string, string | undefined][] = [];
    const getNames = async (practiceId: string, doctorId?: string): Promise<Names> => {
      asked.push([practiceId, doctorId]);
      if (down) throw new Error("The practices API could not be reached");
      return byPractice[practiceId] ?? {};
    };
    return { asked, getNames };
  };
  const named = (api: ReturnType<typeof notificationsApi>, getNames: (p: string, d?: string) => Promise<Names>) =>
    createBookingEmailsJob({ config: CONFIG, queue: api.queue, now, getNames });

  it("go in the patient's emails, asked by the appointment's own practice and doctor, and not in the doctor's", async () => {
    const api = notificationsApi();
    const names = directory({ [practice.id]: { practiceName: "Clinique du Lac", doctorName: "Dr. Amira" } });
    const patient = newPatient();
    const id = await book(practice, patient);

    await named(api, names.getNames).runOnce();

    expect(names.asked).toEqual([[practice.id, practice.doctor]]);
    const [toPatient, toDoctor] = api.sent;
    expect(toPatient.data).toEqual({
      startsAt: at("08:00"),
      timeZone: TZ,
      practiceName: "Clinique du Lac",
      doctorName: "Dr. Amira",
    });
    expect(toDoctor.data).not.toHaveProperty("practiceName");
    expect(toDoctor.data).not.toHaveProperty("doctorName");

    await patientCancels(patient, id);
    await named(api, names.getNames).runOnce();
    const cancelled = api.sent.find((body) => body.template === "booking-cancelled")!;
    expect(cancelled.data).toMatchObject({ practiceName: "Clinique du Lac", doctorName: "Dr. Amira" });
  });

  it("are in the moved email and the reminder", async () => {
    const api = notificationsApi();
    const names = directory({ [practice.id]: { practiceName: "Clinique du Lac", doctorName: "Dr. Amira" } });
    const id = await book(practice, newPatient(), at("08:00", 3));
    await practiceChanges(practice, id, { startsAt: at("09:00", 3) });
    await named(api, names.getNames).runOnce();
    clock = new Date(new Date(at("09:00", 3)).getTime() - 12 * HOUR);
    await named(api, names.getNames).runOnce();

    for (const template of ["booking-moved", "appointment-reminder"])
      expect(api.sent.find((body) => body.template === template)!.data).toMatchObject({
        practiceName: "Clinique du Lac",
        doctorName: "Dr. Amira",
      });
  });

  it("go one at a time when only one is known", async () => {
    const api = notificationsApi();
    await book(practice, newPatient());
    await named(api, directory({ [practice.id]: { practiceName: "Clinique du Lac" } }).getNames).runOnce();
    expect(api.sent[0].data).toEqual({ startsAt: at("08:00"), timeZone: TZ, practiceName: "Clinique du Lac" });
  });

  it("are left out when none is known", async () => {
    const api = notificationsApi();
    await book(practice, newPatient());
    await named(api, directory({}).getNames).runOnce();
    expect(api.sent[0].data).toEqual({ startsAt: at("08:00"), timeZone: TZ });
  });

  it("are left out, and the emails still go at once, when the practices API is down", async () => {
    const api = notificationsApi();
    const id = await book(practice, newPatient());
    await named(api, directory({}, { down: true }).getNames).runOnce();
    expect(api.keys()).toEqual([`booked-patient:${id}`, `booked-doctor:${id}`]);
    expect(api.sent[0].data).toEqual({ startsAt: at("08:00"), timeZone: TZ });
    expect((await mailOf(id))?.owed).toBeUndefined();
  });

  it("are never another practice's, two practices side by side", async () => {
    const other = await newPractice();
    const api = notificationsApi();
    const names = directory({
      [practice.id]: { practiceName: "Here", doctorName: "Dr. Here" },
      [other.id]: { practiceName: "There", doctorName: "Dr. There" },
    });
    const here = await book(practice, newPatient(), at("08:00"));
    const there = await book(other, newPatient(), at("08:00"));

    await named(api, names.getNames).runOnce();

    const toPatient = (id: string) => api.sent.find((body) => body.idempotencyKey === `booked-patient:${id}`)!;
    expect(toPatient(here).data).toMatchObject({ practiceName: "Here", doctorName: "Dr. Here" });
    expect(toPatient(there).data).toMatchObject({ practiceName: "There", doctorName: "Dr. There" });
    expect(new Set(names.asked.map(([practiceId, doctorId]) => `${practiceId}|${doctorId}`))).toEqual(
      new Set([`${practice.id}|${practice.doctor}`, `${other.id}|${other.doctor}`])
    );
  });
});

// ---------------------------------------------------------------- start-up --

describe("on a database of appointments stored before this step", () => {
  it("mails nothing about past events and reminds future booked ones when due", async () => {
    const patient = newPatient();
    const history = await createMedicalHistory(practice.id);
    await MedicalHistories.updateOne({ _id: history._id }, { $set: { linkedUserId: patient.userId } });
    const base = {
      practiceId: practice.id,
      medicalHistoryId: history._id.toString(),
      acts: [],
      confirmedPrice: 0,
      paymentStatus: "PENDING",
      doctorId: practice.doctor,
    };
    const day = 24 * HOUR;
    const now = Date.now();
    const old = (startsIn: number, fields: Record<string, unknown>) => ({
      ...base,
      startsAt: new Date(now + startsIn),
      endsAt: new Date(now + startsIn + 30 * MINUTE),
      createdAt: new Date(now - 30 * day),
      updatedAt: new Date(now - 30 * day),
      ...fields,
    });
    // Raw documents without any `mail`, as they are before this code first starts.
    const { insertedIds } = await Appointments.collection.insertMany([
      old(-10 * day, { status: "COMPLETED", source: "PRACTICE" }),
      old(-2 * HOUR, { status: "BOOKED", source: "PRACTICE" }),
      old(-1 * day, { status: "BOOKED", source: "ONLINE", slots: [new Date(now - day)], patientUserId: patient.userId, patientSnapshot: { fullName: "Old", birthDate: "1990-01-01", phoneNumber: "1", email: "x@example.test" } }),
      old(-3 * day, { status: "CANCELLED", source: "ONLINE", patientUserId: patient.userId, cancelledBy: "PATIENT", cancelledAt: new Date(now - 4 * day) }),
      old(3 * day, { status: "CANCELLED", source: "ONLINE", patientUserId: patient.userId, cancelledBy: "PRACTICE", cancelledAt: new Date(now - day) }),
      old(10 * HOUR, { status: "BOOKED", source: "PRACTICE" }),
      old(3 * day, { status: "BOOKED", source: "ONLINE", slots: [new Date(now + 3 * day)], patientUserId: patient.userId, patientSnapshot: { fullName: "New", birthDate: "1990-01-01", phoneNumber: "1", email: "x@example.test" } }),
    ]);
    const soonId = insertedIds[5].toString();
    const laterId = insertedIds[6].toString();
    const api = notificationsApi();
    clock = new Date(now);

    await job(api).runOnce();
    await job(api).runOnce();

    expect(api.keys()).toEqual([`reminder:${soonId}:${new Date(now + 10 * HOUR).toISOString()}`]);

    clock = new Date(now + 3 * day - 23 * HOUR);
    await job(api).runOnce();
    expect(api.keys()).toEqual([
      `reminder:${soonId}:${new Date(now + 10 * HOUR).toISOString()}`,
      `reminder:${laterId}:${new Date(now + 3 * day).toISOString()}`,
    ]);
    expect(api.sent.every((body) => body.template === "appointment-reminder")).toBe(true);
    expect(await Appointments.countDocuments({})).toBe(7);
  });
});

describe("the kick", () => {
  it("runs a started job right after an event, without the request waiting for it", async () => {
    const api = notificationsApi();
    const started = createBookingEmailsJob({ config: CONFIG, queue: api.queue });
    setActiveBookingEmailsJob(started);
    started.start();
    try {
      // The first pass runs at start; the booking's own kick brings the next.
      const id = await book(practice, newPatient());
      await vi.waitFor(() => expect(api.keys()).toEqual([`booked-patient:${id}`, `booked-doctor:${id}`]), {
        timeout: 5_000,
      });
    } finally {
      setActiveBookingEmailsJob(undefined);
      await started.stop();
    }
  });
});
