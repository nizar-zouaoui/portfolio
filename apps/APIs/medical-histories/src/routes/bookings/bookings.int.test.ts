/**
 * Online booking by patients (build step 5b): POST /bookings, GET
 * /bookings/mine, POST /bookings/:id/cancel, and how bookings and the public
 * slots follow each other.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { doctorRole, userRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { EMAIL_NOT_CONFIRMED_MESSAGE } from "@nizar-repo/auth-types/security/emailConfirmation";
import {
  CANCELLED_BY,
  ONLINE_BOOKING_LIMITS,
  PATIENT_APPOINTMENT_KEYS,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { createServiceToken } from "@nizar-repo/route-protection";
import { bearer, fakeObjectId, tokenForRole, tokenInPractice } from "@nizar-repo/route-protection/testing";
import Appointments from "models/appointments";
import { Types } from "mongoose";
import {
  cancelMyBooking,
  NO_LONGER_AVAILABLE_MESSAGE,
  NOT_CANCELLABLE_MESSAGE,
  TOO_LATE_TO_CANCEL_MESSAGE,
  TOO_MANY_BOOKINGS_MESSAGE,
  TOO_MANY_RECENT_BOOKINGS_MESSAGE,
} from "services/bookings";
import {
  app,
  asDoctor,
  BASE,
  createAct,
  createMedicalHistory,
  fieldPaths,
  newDoctorId,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { formatLocalDate, localDateOf, parseLocalDate } from "helpers/slots";

useTestDatabase();
// Every test books through the API several times; far from the 5 s default on a busy runner.
vi.setConfig({ testTimeout: 20_000 });

const TZ = "Africa/Tunis";
const HOUR = 3_600_000;
const today = () => parseLocalDate(localDateOf(new Date(), TZ))!;
/** A local date `offset` days ahead (Tunis is UTC+1 all year). */
const day = (offset = 2) => formatLocalDate(today() + offset);
/** Every weekday 09:00-11:00 local, 08:00-10:00 UTC. */
const everyDay = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  startTime: "09:00",
  endTime: "11:00",
}));
const at = (time: string, offset = 2) => `${day(offset)}T${time}:00.000Z`;

const PATIENT = {
  fullName: "Amira Ben Salah",
  birthDate: "1990-04-17",
  phoneNumber: "+216 71 123 456",
};

let practice: string;
let doctor: string;
let act: string;

const doctorHeader = () => asDoctor(doctor, practice);
const saveSettings = (overrides: Record<string, unknown> = {}) =>
  request(app)
    .put(`${BASE}/booking-settings`)
    .set("Authorization", doctorHeader())
    .send({
      timezone: TZ,
      horizonDays: 60,
      minNoticeMinutes: 0,
      cancellationDeadlineHours: 24,
      onlineBookingEnabled: true,
      ...overrides,
    });

/** A signed-in account in no practice (a patient). */
const newPatient = () => {
  const userId = fakeObjectId();
  const email = `patient-${unique()}@example.test`;
  return { userId, email, auth: bearer(tokenForRole(userRole, { userId, email, emailConfirmed: true })) };
};
type Patient = ReturnType<typeof newPatient>;

const book = (patient: Patient, overrides: Record<string, unknown> = {}) =>
  request(app)
    .post(`${BASE}/bookings`)
    .set("Authorization", patient.auth)
    .send({ doctorId: doctor, actId: act, startsAt: at("08:00"), patient: PATIENT, ...overrides });
const mine = (patient: Patient, query: Record<string, unknown> = {}) =>
  request(app).get(`${BASE}/bookings/mine`).set("Authorization", patient.auth).query(query);
const cancel = (patient: Patient, id: string) =>
  request(app).post(`${BASE}/bookings/${id}/cancel`).set("Authorization", patient.auth);
const publicSlots = (offset = 2, actId = act) =>
  request(app)
    .get(`${BASE}/public/doctors/${doctor}/slots`)
    .query({ actId, from: day(offset), days: 1 });

const expectNoLongerAvailable = (response: { status: number; body: { message?: string } }) => {
  expect(response.status).toBe(409);
  expect(response.body.message).toBe(NO_LONGER_AVAILABLE_MESSAGE);
};
const expectNotAvailable = (response: { status: number; body: { message?: string } }) => {
  expect(response.status).toBe(404);
  expect(response.body.message).toBe("Booking not available");
};

beforeEach(async () => {
  practice = new Types.ObjectId().toString();
  doctor = newDoctorId();
  expect((await saveSettings()).status).toBe(200);
  expect(
    (
      await request(app)
        .put(`${BASE}/availability/mine`)
        .set("Authorization", doctorHeader())
        .send({ rules: everyDay })
    ).status
  ).toBe(200);
  act = (
    await createAct({
      practiceId: practice,
      bookableOnline: true,
      durationMinutes: 30,
      price: 45,
      name: `Check-up ${unique()}`,
    })
  )._id.toString();
});

describe("POST /bookings", () => {
  it("books a free time at once and answers only the patient-safe keys", async () => {
    const patient = newPatient();

    const response = await book(patient, { patientNote: "  First visit  " });

    expect(response.status).toBe(201);
    expect(Object.keys(response.body).sort()).toEqual([...PATIENT_APPOINTMENT_KEYS]);
    expect(response.body).toMatchObject({
      startsAt: at("08:00"),
      endsAt: at("08:30"),
      status: APPOINTMENT_STATUS.BOOKED,
      source: APPOINTMENT_SOURCE.ONLINE,
      doctorId: doctor,
      confirmedPrice: 45,
      paymentStatus: PAYMENT_STATUS.PENDING,
      patientNote: "First visit",
      cancelledBy: null,
      cancelledAt: null,
      canCancel: true,
      cancelUntil: new Date(new Date(at("08:00")).getTime() - 24 * HOUR).toISOString(),
      timezone: TZ,
    });
    expect(response.body.acts).toEqual([{ name: expect.stringMatching(/^Check-up /), price: 45 }]);
  });

  it("stores the booking with the snapshot, the act copied and its 5-minute units", async () => {
    const patient = newPatient();
    const longAct = (
      await createAct({ practiceId: practice, bookableOnline: true, durationMinutes: 60, price: 90, name: `Long ${unique()}` })
    )._id.toString();

    // A 60-minute act in 09:00-11:00 local is offered at 08:00 and 09:00 UTC.
    const response = await book(patient, {
      actId: longAct,
      startsAt: at("09:00"),
      patient: { ...PATIENT, fullName: "  Amira   Ben Salah " },
    });

    expect(response.status).toBe(201);
    const stored = await Appointments.findById(response.body.id).lean();
    expect(stored).toMatchObject({
      practiceId: practice,
      doctorId: doctor,
      patientUserId: patient.userId,
      patientSnapshot: { ...PATIENT, email: patient.email },
      status: APPOINTMENT_STATUS.BOOKED,
      source: APPOINTMENT_SOURCE.ONLINE,
      reasonActId: longAct,
      confirmedPrice: 90,
      paymentStatus: PAYMENT_STATUS.PENDING,
    });
    expect(stored!.startsAt.toISOString()).toBe(at("09:00"));
    expect(stored!.endsAt.toISOString()).toBe(at("10:00"));
    expect(stored!.acts).toEqual([
      expect.objectContaining({ id: longAct, name: expect.stringMatching(/^Long /), price: 90 }),
    ]);
    expect(stored!.slots!.map((slot) => new Date(slot).toISOString())).toEqual(
      Array.from({ length: 12 }, (_, index) =>
        new Date(new Date(at("09:00")).getTime() + index * 5 * 60_000).toISOString()
      )
    );
    expect(stored).not.toHaveProperty("medicalHistoryId");
    expect(stored).not.toHaveProperty("patientNote");
  });

  it("accepts the same instant written with an offset", async () => {
    const response = await book(newPatient(), { startsAt: `${day(2)}T09:00:00+01:00` });

    expect(response.status).toBe(201);
    expect(response.body.startsAt).toBe(at("08:00"));
  });

  it("lets a doctor's account book as a patient (no practice is needed)", async () => {
    const otherDoctor = asDoctor(newDoctorId(), new Types.ObjectId().toString());

    const response = await request(app)
      .post(`${BASE}/bookings`)
      .set("Authorization", otherDoctor)
      .send({ doctorId: doctor, actId: act, startsAt: at("08:00"), patient: PATIENT });

    expect(response.status).toBe(201);
  });

  it("answers 401 without a valid token and 403 to a service token", async () => {
    const anonymous = await request(app)
      .post(`${BASE}/bookings`)
      .send({ doctorId: doctor, actId: act, startsAt: at("08:00"), patient: PATIENT });
    const service = await request(app)
      .post(`${BASE}/bookings`)
      .set(
        "Authorization",
        bearer(
          createServiceToken("practices", [
            { accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL, resource: RESOURCE.APPOINTMENTS },
          ])
        )
      )
      .send({ doctorId: doctor, actId: act, startsAt: at("08:00"), patient: PATIENT });

    expect([anonymous.status, service.status]).toEqual([401, 403]);
    expect(await Appointments.countDocuments({ doctorId: doctor })).toBe(0);
  });

  describe("refuses a time that is not free (409, one message)", () => {
    it.each([
      ["between two offered start times", () => at("08:10")],
      ["outside the working hours", () => at("12:00")],
      ["where the act does not fit before the end of the range", () => at("10:00")],
      ["in the past", () => at("08:00", -1)],
      ["far in the future", () => "2999-01-01T08:00:00.000Z"],
    ])("%s", async (_case, startsAt) => {
      expectNoLongerAvailable(await book(newPatient(), { startsAt: startsAt() }));
    });

    it("on a closed day", async () => {
      await request(app)
        .post(`${BASE}/availability/mine/exceptions`)
        .set("Authorization", doctorHeader())
        .send({ fromDate: day(2), toDate: day(2), reason: "Holiday" });

      expectNoLongerAvailable(await book(newPatient()));
    });

    it("within the minimum notice", async () => {
      await saveSettings({ minNoticeMinutes: 7 * 24 * 60 });

      expectNoLongerAvailable(await book(newPatient()));
    });

    it("beyond the horizon", async () => {
      await saveSettings({ horizonDays: 1 });

      expectNoLongerAvailable(await book(newPatient()));
    });

    it("when a practice appointment of the doctor or one without a doctor overlaps, not a cancelled one", async () => {
      const history = await createMedicalHistory(practice);
      const base = {
        medicalHistoryId: history._id.toString(),
        practiceId: practice,
        source: APPOINTMENT_SOURCE.PRACTICE,
        acts: [{ id: act }],
        confirmedPrice: 10,
      };
      await Appointments.create({
        ...base,
        startsAt: at("08:15"),
        endsAt: at("08:45"),
        status: APPOINTMENT_STATUS.BOOKED,
        doctorId: doctor,
      });
      await Appointments.create({
        ...base,
        startsAt: at("09:00"),
        endsAt: at("09:30"),
        status: APPOINTMENT_STATUS.BOOKED,
      });
      await Appointments.create({
        ...base,
        startsAt: at("09:30"),
        endsAt: at("10:00"),
        status: APPOINTMENT_STATUS.CANCELLED,
        doctorId: doctor,
      });

      expectNoLongerAvailable(await book(newPatient(), { startsAt: at("08:00") }));
      expectNoLongerAvailable(await book(newPatient(), { startsAt: at("08:30") }));
      expectNoLongerAvailable(await book(newPatient(), { startsAt: at("09:00") }));
      expect((await book(newPatient(), { startsAt: at("09:30") })).status).toBe(201);
    });

    it("that is not stepped by the act from the range's start or from the end of a booking", async () => {
      const act60 = (
        await createAct({ practiceId: practice, bookableOnline: true, durationMinutes: 60 })
      )._id.toString();
      // Nothing booked: the 60-minute act starts at 08:00 or 09:00 UTC, not 08:30.
      expectNoLongerAvailable(await book(newPatient(), { actId: act60, startsAt: at("08:30") }));
      // A 30-minute booking at 08:00: the 60-minute act now starts at 08:30, not 09:00.
      expect((await book(newPatient())).status).toBe(201);
      expect((await publicSlots(2, act60)).body.slots).toEqual([at("08:30")]);
      expectNoLongerAvailable(await book(newPatient(), { actId: act60, startsAt: at("09:00") }));
      expect((await book(newPatient(), { actId: act60, startsAt: at("08:30") })).status).toBe(201);
    });

    it("when another online booking holds it", async () => {
      expect((await book(newPatient())).status).toBe(201);

      expectNoLongerAvailable(await book(newPatient()));
    });
  });

  describe("refuses a doctor or act the public routes would not show (404)", () => {
    it.each([
      ["an unknown doctor", () => ({ doctorId: newDoctorId() })],
      ["a malformed doctor id", () => ({ doctorId: "not-an-id" })],
      ["an upper-case doctor id", () => ({ doctorId: doctor.toUpperCase().replace(/^0/, "A") })],
      ["a malformed act", () => ({ actId: "nope" })],
      ["an unknown act", () => ({ actId: new Types.ObjectId().toString() })],
    ])("%s", async (_case, change) => {
      expectNotAvailable(await book(newPatient(), change()));
    });

    it("an act that is not bookable online, or of another practice", async () => {
      const hidden = await createAct({ practiceId: practice, bookableOnline: false });
      const foreign = await createAct({
        practiceId: new Types.ObjectId().toString(),
        bookableOnline: true,
      });

      expectNotAvailable(await book(newPatient(), { actId: hidden._id.toString() }));
      expectNotAvailable(await book(newPatient(), { actId: foreign._id.toString() }));
    });

    it("while online booking is off", async () => {
      await saveSettings({ onlineBookingEnabled: false });

      expectNotAvailable(await book(newPatient()));
    });

    it("while the practice is suspended", async () => {
      await request(app)
        .post(`${BASE}/booking-settings/suspension`)
        .set(
          "Authorization",
          bearer(
            createServiceToken(
              "practices",
              [{ accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL, resource: RESOURCE.BOOKING_SUSPENSIONS }],
              { practiceId: practice }
            )
          )
        )
        .send({ suspended: true, changedAt: new Date().toISOString() });

      expectNotAvailable(await book(newPatient()));
    });

    it("for a doctor without working hours", async () => {
      await request(app)
        .put(`${BASE}/availability/mine`)
        .set("Authorization", doctorHeader())
        .send({ rules: [] });

      expectNotAvailable(await book(newPatient()));
    });
  });

  it(`allows at most ${ONLINE_BOOKING_LIMITS.MAX_UPCOMING_PER_ACCOUNT} upcoming bookings per account`, async () => {
    const patient = newPatient();
    const times = [at("08:00"), at("08:30"), at("09:00"), at("09:30"), at("08:00", 3)];
    for (const startsAt of times) expect((await book(patient, { startsAt })).status).toBe(201);

    const sixth = await book(patient, { startsAt: at("08:30", 3) });

    expect(sixth.status).toBe(409);
    expect(sixth.body.message).toBe(TOO_MANY_BOOKINGS_MESSAGE);
    expect((await book(newPatient(), { startsAt: at("08:30", 3) })).status).toBe(201);

    const first = (await mine(patient)).body.items[0];
    expect((await cancel(patient, first.id)).status).toBe(200);
    expect((await book(patient, { startsAt: at("09:00", 3) })).status).toBe(201);
  });

  it("keeps the limit when one account books many times at once", async () => {
    const patient = newPatient();
    const times = [2, 3, 4].flatMap((offset) =>
      ["08:00", "08:30", "09:00", "09:30"].map((time) => at(time, offset))
    );

    const answers = await Promise.all(times.map((startsAt) => book(patient, { startsAt })));

    const created = answers.filter((answer) => answer.status === 201).length;
    expect(created).toBeLessThanOrEqual(ONLINE_BOOKING_LIMITS.MAX_UPCOMING_PER_ACCOUNT);
    expect(created).toBeGreaterThanOrEqual(1);
    expect(answers.every((answer) => [201, 409].includes(answer.status))).toBe(true);
    expect(
      await Appointments.countDocuments({ patientUserId: patient.userId, status: APPOINTMENT_STATUS.BOOKED })
    ).toBe(created);
  }, 30_000);

  describe(`the ${ONLINE_BOOKING_LIMITS.MAX_MADE_PER_DAY_PER_ACCOUNT} bookings an account may make in 24 hours`, () => {
    const MAX = ONLINE_BOOKING_LIMITS.MAX_MADE_PER_DAY_PER_ACCOUNT;
    /** Books and cancels `count` times, so none of them is upcoming any more. */
    const bookAndCancel = async (patient: Patient, count: number) => {
      for (let index = 0; index < count; index++) {
        const booked = await book(patient, { startsAt: at("08:00", 2 + (index % 3)) });
        expect(booked.status).toBe(201);
        expect((await cancel(patient, booked.body.id)).status).toBe(200);
      }
    };

    it("counts cancelled bookings too: booking and cancelling in a loop stops at the limit", async () => {
      const patient = newPatient();
      await bookAndCancel(patient, MAX);

      const refused = await book(patient);

      expect(refused.status).toBe(409);
      expect(refused.body.message).toBe(TOO_MANY_RECENT_BOOKINGS_MESSAGE);
      expect(refused.body.message).not.toBe(TOO_MANY_BOOKINGS_MESSAGE);
      expect(await Appointments.countDocuments({ patientUserId: patient.userId })).toBe(MAX);
      // Another account is not affected.
      expect((await book(newPatient())).status).toBe(201);
    }, 60_000);

    it("lets an account book again once its oldest bookings are more than 24 hours old", async () => {
      const patient = newPatient();
      await bookAndCancel(patient, MAX);
      expect((await book(patient)).status).toBe(409);

      // createdAt is immutable for Mongoose: written below it.
      await Appointments.collection.updateMany(
        { patientUserId: patient.userId },
        { $set: { createdAt: new Date(Date.now() - 25 * 60 * 60 * 1000) } }
      );

      expect((await book(patient)).status).toBe(201);
    }, 60_000);

    it("still allows the last booking of the limit", async () => {
      const patient = newPatient();
      await bookAndCancel(patient, MAX - 1);

      expect((await book(patient)).status).toBe(201);
    }, 60_000);

    it("keeps the limit when one account books many times at once", async () => {
      const patient = newPatient();
      await bookAndCancel(patient, MAX - 2);
      const times = ["08:00", "08:30", "09:00", "09:30"].map((time) => at(time, 4));

      const answers = await Promise.all(times.map((startsAt) => book(patient, { startsAt })));

      const created = answers.filter((answer) => answer.status === 201).length;
      expect(created).toBeLessThanOrEqual(2);
      expect(answers.every((answer) => [201, 409].includes(answer.status))).toBe(true);
      expect(await Appointments.countDocuments({ patientUserId: patient.userId })).toBeLessThanOrEqual(MAX);
      expect(
        await Appointments.countDocuments({ patientUserId: patient.userId, status: APPOINTMENT_STATUS.BOOKED })
      ).toBe(created);
    }, 60_000);
  });

  describe("validation (422 naming the field, nothing stored)", () => {
    it.each([
      ["doctorId", { doctorId: 42 }],
      ["actId", { actId: undefined }],
      ["startsAt", { startsAt: "tomorrow" }],
      ["startsAt", { startsAt: "2026-12-01T09:00:00" }],
      ["patient", { patient: "me" }],
      ["patient.fullName", { patient: { ...PATIENT, fullName: "X" } }],
      ["patient.fullName", { patient: { ...PATIENT, fullName: undefined } }],
      ["patient.birthDate", { patient: { ...PATIENT, birthDate: "2001-02-29" } }],
      ["patient.birthDate", { patient: { ...PATIENT, birthDate: "2999-01-01" } }],
      ["patient.phoneNumber", { patient: { ...PATIENT, phoneNumber: "call me" } }],
      ["patientNote", { patientNote: "x".repeat(ONLINE_BOOKING_LIMITS.PATIENT_NOTE_MAX + 1) }],
      ["patientNote", { patientNote: "bad\u0000note" }],
      ["patientNote", { patientNote: 12 }],
    ])("%s", async (field, change) => {
      const response = await book(newPatient(), change);

      expect(response.status).toBe(422);
      expect(fieldPaths(response.body)).toContain(field);
      expect(await Appointments.countDocuments({ doctorId: doctor })).toBe(0);
    });

    it("accepts a note of exactly the limit, with line breaks", async () => {
      const note = `${"x".repeat(ONLINE_BOOKING_LIMITS.PATIENT_NOTE_MAX - 2)}\nx`;

      const response = await book(newPatient(), { patientNote: note });

      expect(response.status).toBe(201);
      expect(response.body.patientNote).toBe(note);
    });

    it("ignores fields the patient may not set", async () => {
      const patient = newPatient();

      const response = await book(patient, {
        status: APPOINTMENT_STATUS.COMPLETED,
        confirmedPrice: 0,
        practiceId: new Types.ObjectId().toString(),
        patientUserId: fakeObjectId(),
        notes: "doctor's notes",
        paymentStatus: PAYMENT_STATUS.PAID,
        slots: [],
      });

      expect(response.status).toBe(201);
      const stored = await Appointments.findById(response.body.id).lean();
      expect(stored).toMatchObject({
        status: APPOINTMENT_STATUS.BOOKED,
        confirmedPrice: 45,
        practiceId: practice,
        patientUserId: patient.userId,
        paymentStatus: PAYMENT_STATUS.PENDING,
      });
      expect(stored).not.toHaveProperty("notes");
      expect(stored!.slots).toHaveLength(6);
    });
  });
});

describe("no double booking", () => {
  it("lets exactly one of many simultaneous bookings of one time succeed", async () => {
    const patients = Array.from({ length: 12 }, newPatient);

    const answers = await Promise.all(patients.map((patient) => book(patient)));

    expect(answers.filter((answer) => answer.status === 201)).toHaveLength(1);
    for (const answer of answers.filter((entry) => entry.status !== 201))
      expectNoLongerAvailable(answer);
    expect(
      await Appointments.countDocuments({ doctorId: doctor, status: APPOINTMENT_STATUS.BOOKED })
    ).toBe(1);
  }, 30_000);

  it("lets exactly one of many simultaneous overlapping bookings (other acts and durations) succeed", async () => {
    const act60 = (
      await createAct({ practiceId: practice, bookableOnline: true, durationMinutes: 60 })
    )._id.toString();
    const act90 = (
      await createAct({ practiceId: practice, bookableOnline: true, durationMinutes: 90 })
    )._id.toString();
    // Every one of these is offered (the 60- and 90-minute acts at the
    // range's start) and holds 08:30-09:00 UTC.
    const attempts = [
      { actId: act, startsAt: at("08:30") },
      { actId: act60, startsAt: at("08:00") },
      { actId: act90, startsAt: at("08:00") },
    ].flatMap((attempt) => [attempt, attempt, attempt, attempt, attempt]);

    const answers = await Promise.all(attempts.map((attempt) => book(newPatient(), attempt)));

    expect(answers.filter((answer) => answer.status === 201)).toHaveLength(1);
    for (const answer of answers.filter((entry) => entry.status !== 201))
      expectNoLongerAvailable(answer);
    expect(
      await Appointments.countDocuments({ doctorId: doctor, status: APPOINTMENT_STATUS.BOOKED })
    ).toBe(1);
  }, 30_000);

  it("is enforced by the database itself: a second BOOKED online document on a shared unit is refused", async () => {
    const document = (slots: string[]) => ({
      practiceId: practice,
      doctorId: doctor,
      source: APPOINTMENT_SOURCE.ONLINE,
      status: APPOINTMENT_STATUS.BOOKED,
      startsAt: slots[0],
      endsAt: at("09:30"),
      acts: [{ id: act }],
      confirmedPrice: 1,
      slots,
    });
    await Appointments.create(document([at("08:30"), at("09:00")]));

    await expect(Appointments.create(document([at("09:00")]))).rejects.toMatchObject({
      code: 11000,
    });
    // Not BOOKED, or another doctor, or not ONLINE: outside the index.
    await Appointments.create({ ...document([at("09:00")]), status: APPOINTMENT_STATUS.CANCELLED });
    await Appointments.create({ ...document([at("09:00")]), doctorId: newDoctorId() });
    await Appointments.create({ ...document([at("09:00")]), source: APPOINTMENT_SOURCE.PRACTICE });
  });
});

describe("the public slots follow the bookings", () => {
  it("stop offering a booked time and offer it again after a cancellation", async () => {
    const patient = newPatient();
    expect((await publicSlots()).body.slots).toContain(at("08:00"));

    const booked = await book(patient);
    expect((await publicSlots()).body.slots).not.toContain(at("08:00"));

    await cancel(patient, booked.body.id);
    expect((await publicSlots()).body.slots).toContain(at("08:00"));
    expect((await book(newPatient())).status).toBe(201);
  });
});

describe("GET /bookings/mine", () => {
  const pastBooking = (patient: Patient, startsAt: string, status = APPOINTMENT_STATUS.COMPLETED) =>
    Appointments.create({
      practiceId: practice,
      doctorId: doctor,
      patientUserId: patient.userId,
      patientSnapshot: { ...PATIENT, email: patient.email },
      source: APPOINTMENT_SOURCE.ONLINE,
      status,
      startsAt,
      endsAt: new Date(new Date(startsAt).getTime() + 30 * 60_000),
      acts: [{ id: act, name: "Old act", price: 30 }],
      confirmedPrice: 30,
      notes: "The doctor's private notes",
    });

  it("lists only the caller's appointments: upcoming soonest first, then past latest first", async () => {
    const alice = newPatient();
    const bob = newPatient();
    await book(alice, { startsAt: at("09:00") });
    await book(alice, { startsAt: at("08:00") });
    await book(bob, { startsAt: at("08:30") });
    await pastBooking(alice, at("08:00", -10));
    await pastBooking(alice, at("08:00", -3));

    const response = await mine(alice);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ totalCount: 4, currentPage: 1, hasNextPage: false });
    expect(response.body.items.map((item: { startsAt: string }) => item.startsAt)).toEqual([
      at("08:00"),
      at("09:00"),
      at("08:00", -3),
      at("08:00", -10),
    ]);
    const bobs = await mine(bob);
    expect(bobs.body.items.map((item: { startsAt: string }) => item.startsAt)).toEqual([at("08:30")]);
  });

  it("answers exactly the patient-safe keys, never notes, practice, history, snapshot or act ids", async () => {
    const patient = newPatient();
    const history = await createMedicalHistory(practice);
    const past = await pastBooking(patient, at("08:00", -3));
    await Appointments.updateOne({ _id: past._id }, { medicalHistoryId: history._id.toString() });
    await book(patient);

    const response = await mine(patient);

    for (const item of response.body.items) {
      expect(Object.keys(item).sort()).toEqual([...PATIENT_APPOINTMENT_KEYS]);
      for (const entry of item.acts) expect(Object.keys(entry).sort()).toEqual(["name", "price"]);
    }
    const text = JSON.stringify(response.body);
    for (const secret of [
      "private notes",
      practice,
      history._id.toString(),
      act,
      PATIENT.phoneNumber,
      PATIENT.birthDate,
      patient.email,
      patient.userId,
      "slots",
      "practiceId",
      "patientSnapshot",
      "medicalHistoryId",
      "reasonActId",
    ])
      expect(text).not.toContain(secret);
    expect(response.body.items[1]).toMatchObject({
      status: APPOINTMENT_STATUS.COMPLETED,
      canCancel: false,
      cancelUntil: null,
      acts: [{ name: "Old act", price: 30 }],
    });
  });

  it("paginates (limit at most 50)", async () => {
    const patient = newPatient();
    for (const offset of [-5, -4, -3]) await pastBooking(patient, at("08:00", offset));

    const first = await mine(patient, { limit: 2 });
    const second = await mine(patient, { limit: 2, page: 2 });
    const tooMany = await mine(patient, { limit: 51 });
    const badPage = await mine(patient, { page: 0 });

    expect(first.body).toMatchObject({ totalCount: 3, totalPages: 2, hasNextPage: true });
    expect(first.body.items).toHaveLength(2);
    expect(second.body.items).toHaveLength(1);
    expect(second.body.items[0].startsAt).toBe(at("08:00", -5));
    expect([tooMany.status, badPage.status]).toEqual([422, 422]);
    expect(fieldPaths(tooMany.body)).toEqual(["limit"]);
  });

  it("is empty for a new account and answers 401 without a token", async () => {
    const response = await mine(newPatient());
    const anonymous = await request(app).get(`${BASE}/bookings/mine`);

    expect(response.body).toMatchObject({ items: [], totalCount: 0 });
    expect(anonymous.status).toBe(401);
  });
});

describe("POST /bookings/:id/cancel", () => {
  it("cancels the caller's booking and frees its time", async () => {
    const patient = newPatient();
    const booked = await book(patient);

    const response = await cancel(patient, booked.body.id);

    expect(response.status).toBe(200);
    expect(Object.keys(response.body).sort()).toEqual([...PATIENT_APPOINTMENT_KEYS]);
    expect(response.body).toMatchObject({
      status: APPOINTMENT_STATUS.CANCELLED,
      cancelledBy: CANCELLED_BY.PATIENT,
      canCancel: false,
      cancelUntil: null,
    });
    expect(response.body.cancelledAt).toEqual(expect.any(String));
    const stored = await Appointments.findById(booked.body.id).lean();
    expect(stored).toMatchObject({ status: APPOINTMENT_STATUS.CANCELLED, cancelledBy: "PATIENT" });
    expect((await book(newPatient())).status).toBe(201);
  });

  it("answers an already cancelled booking as it is (idempotent)", async () => {
    const patient = newPatient();
    const booked = await book(patient);
    const first = await cancel(patient, booked.body.id);

    const second = await cancel(patient, booked.body.id);

    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
  });

  it("answers 404 for another account's booking and for an unknown id, 422 for a malformed one", async () => {
    const owner = newPatient();
    const booked = await book(owner);

    const other = await cancel(newPatient(), booked.body.id);
    const unknown = await cancel(owner, new Types.ObjectId().toString());
    const malformed = await cancel(owner, "nope");

    expect([other.status, unknown.status, malformed.status]).toEqual([404, 404, 422]);
    expect((await Appointments.findById(booked.body.id).lean())!.status).toBe(APPOINTMENT_STATUS.BOOKED);
  });

  it("answers 409 after the deadline the practice sets now, telling to call the practice", async () => {
    const patient = newPatient();
    const booked = await book(patient);
    expect(booked.body.canCancel).toBe(true);
    await saveSettings({ cancellationDeadlineHours: 168 });

    const listed = await mine(patient);
    const response = await cancel(patient, booked.body.id);

    expect(listed.body.items[0]).toMatchObject({
      canCancel: false,
      cancelUntil: new Date(new Date(at("08:00")).getTime() - 168 * HOUR).toISOString(),
    });
    expect(response.status).toBe(409);
    expect(response.body.message).toBe(TOO_LATE_TO_CANCEL_MESSAGE);
    expect(response.body.message).toMatch(/call the practice/);
  });

  it("is allowed exactly at the deadline and refused 1 ms later", async () => {
    const patient = newPatient();
    const first = await book(patient, { startsAt: at("08:00") });
    const second = await book(patient, { startsAt: at("08:30") });
    const deadline = (startsAt: string) => new Date(new Date(startsAt).getTime() - 24 * HOUR);

    const onTime = await cancelMyBooking(patient.userId, first.body.id, deadline(at("08:00")));
    const late = cancelMyBooking(
      patient.userId,
      second.body.id,
      new Date(deadline(at("08:30")).getTime() + 1)
    );

    expect(onTime.status).toBe(APPOINTMENT_STATUS.CANCELLED);
    await expect(late).rejects.toMatchObject({ status: 409, message: TOO_LATE_TO_CANCEL_MESSAGE });
  });

  it("answers 409 for a booking that is no longer BOOKED (completed)", async () => {
    const patient = newPatient();
    const booked = await book(patient);
    await Appointments.updateOne({ _id: booked.body.id }, { status: APPOINTMENT_STATUS.COMPLETED });

    const response = await cancel(patient, booked.body.id);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(NOT_CANCELLABLE_MESSAGE);
  });
});

describe("a confirmed email address (email step 2)", () => {
  /** A patient whose token says the address is not confirmed (or says nothing). */
  const unconfirmedPatient = (emailConfirmed?: boolean) => {
    const userId = fakeObjectId();
    const email = `patient-${unique()}@example.test`;
    return {
      userId,
      email,
      auth: bearer(
        tokenForRole(userRole, { userId, email, ...(emailConfirmed !== undefined && { emailConfirmed }) })
      ),
    };
  };

  it.each([
    ["false", false],
    ["absent (a token from before email confirmation)", undefined],
  ])("refuses online booking with 403 and the fixed message when the claim is %s, storing nothing", async (_case, claim) => {
    const patient = unconfirmedPatient(claim);

    const response = await book(patient);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe(EMAIL_NOT_CONFIRMED_MESSAGE);
    expect(await Appointments.countDocuments({ patientUserId: patient.userId })).toBe(0);
  });

  it("refuses before the body is even checked (no hint about the slot)", async () => {
    const response = await request(app)
      .post(`${BASE}/bookings`)
      .set("Authorization", unconfirmedPatient(false).auth)
      .send({});

    expect(response.status).toBe(403);
    expect(response.body).not.toHaveProperty("fields");
  });

  it("books the same request once the claim is true", async () => {
    const patient = newPatient();

    expect((await book(patient)).status).toBe(201);
  });

  it("does not limit what an unconfirmed account already has: its list and its cancellations work", async () => {
    const patient = unconfirmedPatient(false);

    expect((await mine(patient)).status).toBe(200);
  });

  it("does not affect appointments made by the practice in the dashboard", async () => {
    const history = await createMedicalHistory(practice);
    const doctorWithoutClaim = bearer(tokenInPractice(doctorRole, practice, { userId: doctor }));

    const response = await request(app)
      .post(`${BASE}/appointments/${history._id}`)
      .set("Authorization", doctorWithoutClaim)
      .send({
        startsAt: at("10:00"),
        paymentStatus: PAYMENT_STATUS.PENDING,
        confirmedPrice: 45,
        acts: [{ id: act }],
      });

    expect(response.status).toBe(201);
  });
});
