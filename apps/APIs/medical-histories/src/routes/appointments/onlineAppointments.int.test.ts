/**
 * The practice's side of online bookings (build step 5b): GET
 * /appointments/online, cancelling and moving an online booking through
 * PATCH /appointments/:id, and the fields a practice may never write.
 */
import { userRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { CANCELLED_BY } from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { bearer, fakeObjectId, tokenForRole } from "@nizar-repo/route-protection/testing";
import Appointments from "models/appointments";
import { Types } from "mongoose";
import { ONLINE_COLLISION_MESSAGE } from "services/appointments";
import {
  app,
  as,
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
const today = () => parseLocalDate(localDateOf(new Date(), TZ))!;
const day = (offset = 2) => formatLocalDate(today() + offset);
const at = (time: string, offset = 2) => `${day(offset)}T${time}:00.000Z`;
const everyDay = [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
  weekday,
  startTime: "09:00",
  endTime: "11:00",
}));
const PATIENT = { fullName: "Amira Ben Salah", birthDate: "1990-04-17", phoneNumber: "+216 71 123 456" };

let practice: string;
let doctor: string;
let act: string;

const doctorHeader = (practiceId = practice) => asDoctor(doctor, practiceId);
const ONLINE = `${BASE}/appointments/online`;

const setUpPractice = async (practiceId: string, doctorId: string) => {
  const header = asDoctor(doctorId, practiceId);
  await request(app).put(`${BASE}/booking-settings`).set("Authorization", header).send({
    timezone: TZ,
    horizonDays: 60,
    minNoticeMinutes: 0,
    cancellationDeadlineHours: 24,
    onlineBookingEnabled: true,
  });
  await request(app)
    .put(`${BASE}/availability/mine`)
    .set("Authorization", header)
    .send({ rules: everyDay });
  return (
    await createAct({ practiceId, bookableOnline: true, durationMinutes: 30, price: 45, name: `Check-up ${unique()}` })
  )._id.toString();
};

const newPatient = () => {
  const userId = fakeObjectId();
  const email = `patient-${unique()}@example.test`;
  return { userId, email, auth: bearer(tokenForRole(userRole, { userId, email, emailConfirmed: true })) };
};

const book = async (
  startsAt: string,
  { doctorId = doctor, actId = act, note }: { doctorId?: string; actId?: string; note?: string } = {}
) => {
  const patient = newPatient();
  const response = await request(app)
    .post(`${BASE}/bookings`)
    .set("Authorization", patient.auth)
    .send({ doctorId, actId, startsAt, patient: PATIENT, ...(note && { patientNote: note }) });
  expect(response.status).toBe(201);
  return { id: response.body.id as string, patient };
};

const patch = (id: string, body: Record<string, unknown>, header = doctorHeader()) =>
  request(app).patch(`${BASE}/appointments/${id}`).set("Authorization", header).send(body);
/** The 5-minute units from `from` (included) to `to` (excluded), "HH:mm" of day 2. */
const unitsOf = (from: string, to: string) => {
  const units: string[] = [];
  for (let unit = new Date(at(from)).getTime(); unit < new Date(at(to)).getTime(); unit += 5 * 60_000)
    units.push(new Date(unit).toISOString());
  return units;
};

const storedSlots = async (id: string) =>
  ((await Appointments.findById(id).lean())!.slots ?? []).map((slot) => new Date(slot).toISOString());

beforeEach(async () => {
  practice = new Types.ObjectId().toString();
  doctor = newDoctorId();
  act = await setUpPractice(practice, doctor);
});

describe("GET /appointments/online", () => {
  it("lists the practice's online bookings upcoming first, with the patient snapshot and note", async () => {
    const later = await book(at("09:00"), { note: "Tooth ache" });
    const sooner = await book(at("08:00"));
    const history = await createMedicalHistory(practice);
    await Appointments.create({
      medicalHistoryId: history._id.toString(),
      practiceId: practice,
      source: APPOINTMENT_SOURCE.PRACTICE,
      status: APPOINTMENT_STATUS.BOOKED,
      startsAt: at("08:30"),
      endsAt: at("09:00"),
      acts: [{ id: act }],
      confirmedPrice: 10,
    });

    const response = await request(app).get(ONLINE).set("Authorization", doctorHeader());

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ totalCount: 2, currentPage: 1 });
    expect(response.body.items.map((item: { _id: string }) => item._id)).toEqual([sooner.id, later.id]);
    expect(response.body.items[1]).toMatchObject({
      startsAt: at("09:00"),
      status: APPOINTMENT_STATUS.BOOKED,
      source: APPOINTMENT_SOURCE.ONLINE,
      doctorId: doctor,
      reasonActId: act,
      patientNote: "Tooth ache",
      patientSnapshot: { ...PATIENT, email: later.patient.email },
    });
    for (const item of response.body.items) {
      expect(item).not.toHaveProperty("slots");
      expect(item).not.toHaveProperty("patientUserId");
      expect(item).not.toHaveProperty("practiceId");
    }
  });

  it("never shows another practice's bookings", async () => {
    const otherPractice = new Types.ObjectId().toString();
    const otherDoctor = newDoctorId();
    const otherAct = await setUpPractice(otherPractice, otherDoctor);
    await book(at("08:00"), { doctorId: otherDoctor, actId: otherAct });
    const own = await book(at("08:00"));

    const response = await request(app).get(ONLINE).set("Authorization", doctorHeader());
    const theirs = await request(app)
      .get(ONLINE)
      .set("Authorization", asDoctor(otherDoctor, otherPractice));

    expect(response.body.items.map((item: { _id: string }) => item._id)).toEqual([own.id]);
    expect(theirs.body.items).toHaveLength(1);
    expect(theirs.body.items[0]._id).not.toBe(own.id);
  });

  it("filters by status and validates the query", async () => {
    const kept = await book(at("08:00"));
    const cancelled = await book(at("09:00"));
    await patch(cancelled.id, { status: APPOINTMENT_STATUS.CANCELLED });

    const onlyCancelled = await request(app)
      .get(ONLINE)
      .query({ status: "CANCELLED" })
      .set("Authorization", doctorHeader());
    const onlyBooked = await request(app)
      .get(ONLINE)
      .query({ status: "BOOKED" })
      .set("Authorization", doctorHeader());
    const bad = await request(app)
      .get(ONLINE)
      .query({ status: "LOST", limit: 500 })
      .set("Authorization", doctorHeader());

    expect(onlyCancelled.body.items.map((item: { _id: string }) => item._id)).toEqual([cancelled.id]);
    expect(onlyBooked.body.items.map((item: { _id: string }) => item._id)).toEqual([kept.id]);
    expect(bad.status).toBe(422);
    expect(fieldPaths(bad.body).sort()).toEqual(["limit", "status"]);
  });

  it("answers 401 without a token, 403 without the privilege or without a practice", async () => {
    const anonymous = await request(app).get(ONLINE);
    const user = await request(app).get(ONLINE).set("Authorization", as.USER(practice));
    const noPractice = await request(app).get(ONLINE).set("Authorization", as.DOCTOR(null));

    expect([anonymous.status, user.status, noPractice.status]).toEqual([401, 403, 403]);
  });
});

describe("GET /appointments/:id", () => {
  it("answers an online booking to its practice and 404 to another", async () => {
    const booked = await book(at("08:00"));

    const own = await request(app).get(`${BASE}/appointments/${booked.id}`).set("Authorization", doctorHeader());
    const other = await request(app)
      .get(`${BASE}/appointments/${booked.id}`)
      .set("Authorization", as.DOCTOR(new Types.ObjectId().toString()));

    expect(own.status).toBe(200);
    expect(own.body).toMatchObject({ source: APPOINTMENT_SOURCE.ONLINE, patientSnapshot: PATIENT });
    expect(other.status).toBe(404);
  });
});

describe("PATCH /appointments/:id on an online booking", () => {
  it("records a cancellation by the practice and frees the time", async () => {
    const booked = await book(at("08:00"));

    const response = await patch(booked.id, { status: APPOINTMENT_STATUS.CANCELLED });

    expect(response.status).toBe(200);
    const stored = await Appointments.findById(booked.id).lean();
    expect(stored).toMatchObject({ status: APPOINTMENT_STATUS.CANCELLED, cancelledBy: CANCELLED_BY.PRACTICE });
    expect(stored!.cancelledAt).toBeInstanceOf(Date);
    const seen = await request(app).get(`${BASE}/bookings/mine`).set("Authorization", booked.patient.auth);
    expect(seen.body.items[0]).toMatchObject({ status: "CANCELLED", cancelledBy: "PRACTICE", canCancel: false });
    await book(at("08:00"));
  });

  it("refuses to book it again (409) when its time was taken meanwhile, and clears the cancellation otherwise", async () => {
    const first = await book(at("08:00"));
    await patch(first.id, { status: APPOINTMENT_STATUS.CANCELLED });
    const second = await book(at("08:00"));

    const collision = await patch(first.id, { status: APPOINTMENT_STATUS.BOOKED });
    await patch(second.id, { status: APPOINTMENT_STATUS.CANCELLED });
    const rebooked = await patch(first.id, { status: APPOINTMENT_STATUS.BOOKED });

    expect(collision.status).toBe(409);
    expect(collision.body.message).toBe(ONLINE_COLLISION_MESSAGE);
    expect(rebooked.status).toBe(200);
    const stored = await Appointments.findById(first.id).lean();
    expect(stored!.status).toBe(APPOINTMENT_STATUS.BOOKED);
    expect(stored).not.toHaveProperty("cancelledBy");
    expect(stored).not.toHaveProperty("cancelledAt");
  });

  describe("a booking made before the 5-minute units, set back to BOOKED", () => {
    /** A cancelled booking 08:00Z-08:30Z whose stored units are those of a former 30-minute grid. */
    const cancelledWithOldUnits = async (status = APPOINTMENT_STATUS.CANCELLED) => {
      const old = await book(at("08:00"));
      await patch(old.id, { status });
      await Appointments.collection.updateOne(
        { _id: new Types.ObjectId(old.id) },
        { $set: { slots: [new Date(at("08:00"))] } }
      );
      return old;
    };

    it.each([
      ["cancelled", APPOINTMENT_STATUS.CANCELLED],
      ["completed", APPOINTMENT_STATUS.COMPLETED],
      ["no-show", APPOINTMENT_STATUS.NO_SHOW],
    ])("refuses cleanly (409) when a newer booking overlaps a %s one set back to BOOKED, and stores nothing", async (_name, status) => {
      const old = await cancelledWithOldUnits(status);
      // A 25-minute act is offered at 08:25: it overlaps 08:25-08:30 of the old booking.
      const short = (
        await createAct({ practiceId: practice, bookableOnline: true, durationMinutes: 25, price: 30, name: `Short ${unique()}` })
      )._id.toString();
      const newer = await book(at("08:25"), { actId: short });

      const refused = await patch(old.id, { status: APPOINTMENT_STATUS.BOOKED });

      expect(refused.status).toBe(409);
      expect(refused.body.message).toBe(ONLINE_COLLISION_MESSAGE);
      const stored = await Appointments.findById(old.id).lean();
      expect(stored!.status).toBe(status);
      expect(await storedSlots(old.id)).toEqual([at("08:00")]);
      expect(await storedSlots(newer.id)).toEqual(unitsOf("08:25", "08:50"));
    });

    it("accepts it without an overlap and stores 5-minute units", async () => {
      const old = await cancelledWithOldUnits();
      await book(at("08:30"));

      const accepted = await patch(old.id, { status: APPOINTMENT_STATUS.BOOKED });

      expect(accepted.status).toBe(200);
      expect(await storedSlots(old.id)).toEqual(unitsOf("08:00", "08:30"));
    });

    it("keeps old units of a cancelled booking harmless: it does not block a time", async () => {
      await cancelledWithOldUnits();
      const second = await book(at("08:00"));
      expect(await storedSlots(second.id)).toEqual(unitsOf("08:00", "08:30"));
    });
  });

  it("recomputes endsAt and the slot units when the practice moves it", async () => {
    const booked = await book(at("08:00"));

    const response = await patch(booked.id, { startsAt: at("09:30") });

    expect(response.status).toBe(200);
    const stored = await Appointments.findById(booked.id).lean();
    expect(stored!.endsAt.toISOString()).toBe(at("10:00"));
    expect(await storedSlots(booked.id)).toEqual(unitsOf("09:30", "10:00"));
    // The old time is free again, the new one is not.
    const slots = await request(app)
      .get(`${BASE}/public/doctors/${doctor}/slots`)
      .query({ actId: act, from: day(2), days: 1 });
    expect(slots.body.slots).toContain(at("08:00"));
    expect(slots.body.slots).not.toContain(at("09:30"));
  });

  it("counts every 5-minute unit a move off 5-minute clock times touches", async () => {
    const booked = await book(at("08:00"));

    await patch(booked.id, { startsAt: at("08:42"), endsAt: at("09:08") });

    expect(await storedSlots(booked.id)).toEqual(unitsOf("08:40", "09:10"));
  });

  it("answers 409 and changes nothing when the move collides with another online booking", async () => {
    const moving = await book(at("08:00"));
    await book(at("09:00"));

    const onto = await patch(moving.id, { startsAt: at("09:00") });
    const overlapping = await patch(moving.id, { startsAt: at("08:45"), endsAt: at("09:15") });

    for (const response of [onto, overlapping]) {
      expect(response.status).toBe(409);
      expect(response.body.message).toBe(ONLINE_COLLISION_MESSAGE);
    }
    const stored = await Appointments.findById(moving.id).lean();
    expect(stored!.startsAt.toISOString()).toBe(at("08:00"));
    expect(await storedSlots(moving.id)).toEqual(unitsOf("08:00", "08:30"));
  });

  it("never writes patientUserId, patientSnapshot, source, slots or the practice", async () => {
    const booked = await book(at("08:00"));
    const before = await Appointments.findById(booked.id).lean();

    const response = await patch(booked.id, {
      patientUserId: fakeObjectId(),
      patientSnapshot: { fullName: "Someone Else", birthDate: "2000-01-01", phoneNumber: "000", email: "x@y.z" },
      source: APPOINTMENT_SOURCE.PRACTICE,
      slots: [at("10:00", 5)],
      practiceId: new Types.ObjectId().toString(),
      reasonActId: new Types.ObjectId().toString(),
      cancelledBy: CANCELLED_BY.PATIENT,
      notes: "The doctor's notes",
    });

    expect(response.status).toBe(200);
    const after = await Appointments.findById(booked.id).lean();
    expect(after).toMatchObject({
      patientUserId: before!.patientUserId,
      patientSnapshot: before!.patientSnapshot,
      source: APPOINTMENT_SOURCE.ONLINE,
      practiceId: practice,
      reasonActId: before!.reasonActId,
      notes: "The doctor's notes",
    });
    expect(after).not.toHaveProperty("cancelledBy");
    expect(await storedSlots(booked.id)).toEqual(unitsOf("08:00", "08:30"));
    // The doctor's notes never reach the patient.
    const seen = await request(app).get(`${BASE}/bookings/mine`).set("Authorization", booked.patient.auth);
    expect(JSON.stringify(seen.body)).not.toContain("doctor's notes");
  });

  it("keeps the names and prices of new acts on an online booking", async () => {
    const booked = await book(at("08:00"));
    const other = await createAct({ practiceId: practice, name: `Filling ${unique()}`, price: 70 });

    await patch(booked.id, { acts: [{ id: other._id.toString(), teeth: "11" }] });

    const seen = await request(app).get(`${BASE}/bookings/mine`).set("Authorization", booked.patient.auth);
    expect(seen.body.items[0].acts).toEqual([{ name: other.name, price: 70 }]);
  });
});

describe("cancelling a practice appointment", () => {
  it("records cancelledBy PRACTICE too", async () => {
    const history = await createMedicalHistory(practice);
    const created = await Appointments.create({
      medicalHistoryId: history._id.toString(),
      practiceId: practice,
      source: APPOINTMENT_SOURCE.PRACTICE,
      status: APPOINTMENT_STATUS.BOOKED,
      startsAt: at("08:00"),
      endsAt: at("08:30"),
      acts: [{ id: act }],
      confirmedPrice: 10,
    });

    await patch(created._id.toString(), { status: APPOINTMENT_STATUS.CANCELLED });

    const stored = await Appointments.findById(created._id).lean();
    expect(stored).toMatchObject({ cancelledBy: CANCELLED_BY.PRACTICE });
    expect(stored).not.toHaveProperty("slots");
  });
});
