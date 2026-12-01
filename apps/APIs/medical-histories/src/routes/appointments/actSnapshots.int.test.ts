/**
 * Appointments keep what they were made with (build step 6b): every
 * appointment stores each act's name and price as they were when the act was
 * put on it, and every read shows those stored values, so renaming,
 * re-pricing or archiving an act never changes an existing appointment, for
 * the practice or for the patient. Legacy entries without stored values fall
 * back to the act's current values (same practice only).
 */
import { doctorRole, userRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { PATIENT_APPOINTMENT_KEYS } from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { bearer, fakeObjectId, tokenForRole, tokenInPractice } from "@nizar-repo/route-protection/testing";
import Appointments from "models/appointments";
import { Types } from "mongoose";
import {
  app,
  as,
  BASE,
  createAct,
  createMedicalHistory,
  newAppointment,
  newDoctorId,
  PRACTICE_A,
  PRACTICE_B,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it, vi } from "vitest";

import { formatLocalDate, localDateOf, parseLocalDate } from "helpers/slots";

useTestDatabase();
// Several requests per test (bookings, links); far from the 5 s default.
vi.setConfig({ testTimeout: 20_000 });

const ACTS = `${BASE}/acts`;
const APPOINTMENTS = `${BASE}/appointments`;
const HISTORIES = `${BASE}/medical-histories`;

const changeAct = (id: unknown, body: object, header = as.DOCTOR()) =>
  request(app).patch(`${ACTS}/${id}`).set("Authorization", header).send(body);
const archiveAct = (id: unknown, header = as.DOCTOR()) =>
  request(app).delete(`${ACTS}/${id}`).set("Authorization", header);
const post = (historyId: unknown, body: object, header = as.DOCTOR()) =>
  request(app).post(`${APPOINTMENTS}/${historyId}`).set("Authorization", header).send(body);
const patch = (id: unknown, body: object, header = as.DOCTOR()) =>
  request(app).patch(`${APPOINTMENTS}/${id}`).set("Authorization", header).send(body);
const getOne = (id: unknown, header = as.DOCTOR()) =>
  request(app).get(`${APPOINTMENTS}/${id}`).set("Authorization", header);
const historyPage = (id: unknown, header = as.DOCTOR()) =>
  request(app).get(`${HISTORIES}/${id}`).set("Authorization", header);

/** Renames, re-prices and archives the act, as the practice. */
const renameRepriceArchive = async (id: unknown, header = as.DOCTOR()) => {
  expect((await changeAct(id, { name: `Renamed ${unique()}`, price: 999 }, header)).status).toBe(200);
  expect((await archiveAct(id, header)).status).toBe(200);
};

/** A practice-entered appointment with the given acts, created through the API. */
const appointmentWith = async (actIds: string[], header = as.DOCTOR(), practiceId = PRACTICE_A) => {
  const history = await createMedicalHistory(practiceId);
  expect((await post(history._id, newAppointment(actIds), header)).status).toBe(201);
  const appointment = await Appointments.findOne({ medicalHistoryId: history._id.toString() }).lean();
  return { history, appointment: appointment! };
};

const pick = (acts: { id?: string; name?: string; price?: number }[]) =>
  acts.map(({ id, name, price }) => ({ id, name, price }));

describe("practice-entered appointments store each act's name and price", () => {
  it("on create, from the act as it is then", async () => {
    const act = await createAct({ price: 80 });

    const { appointment } = await appointmentWith([act._id.toString()]);

    expect(pick(appointment.acts)).toEqual([{ id: act._id.toString(), name: act.name, price: 80 }]);
  });

  it("when acts are replaced: a new act gets its current values, an act already there keeps its stored ones", async () => {
    const kept = await createAct({ price: 50 });
    const { appointment } = await appointmentWith([kept._id.toString()]);
    await changeAct(kept._id, { name: `Kept renamed ${unique()}`, price: 51 });
    const added = await createAct({ price: 30 });

    const response = await patch(appointment._id, {
      acts: [{ id: kept._id.toString() }, { id: added._id.toString() }],
    });

    expect(response.status).toBe(200);
    const stored = await Appointments.findById(appointment._id).lean();
    expect(pick(stored!.acts)).toEqual([
      { id: kept._id.toString(), name: kept.name, price: 50 },
      { id: added._id.toString(), name: added.name, price: 30 },
    ]);
  });

  it("a second copy of the same act added now gets the current values", async () => {
    const act = await createAct({ price: 40 });
    const { appointment } = await appointmentWith([act._id.toString()]);
    await changeAct(act._id, { price: 45 });

    await patch(appointment._id, { acts: [{ id: act._id.toString() }, { id: act._id.toString() }] });

    const stored = await Appointments.findById(appointment._id).lean();
    expect(stored!.acts.map((entry) => entry.price)).toEqual([40, 45]);
  });

  it("keeps the stored values through an unrelated update", async () => {
    const act = await createAct({ price: 60 });
    const { appointment } = await appointmentWith([act._id.toString()]);
    await changeAct(act._id, { name: `Later ${unique()}`, price: 61 });

    await patch(appointment._id, { notes: "Unrelated change of the notes", status: APPOINTMENT_STATUS.COMPLETED });

    const stored = await Appointments.findById(appointment._id).lean();
    expect(pick(stored!.acts)).toEqual([{ id: act._id.toString(), name: act.name, price: 60 }]);
  });

  it("ignores names and prices sent in the body, on create and on update", async () => {
    const act = await createAct({ price: 70 });
    const history = await createMedicalHistory();
    await post(history._id, newAppointment([], { acts: [{ id: act._id.toString(), name: "Free", price: 0 }] }));
    const appointment = await Appointments.findOne({ medicalHistoryId: history._id.toString() }).lean();
    const other = await createAct({ price: 25 });

    await patch(appointment!._id, { acts: [{ id: other._id.toString(), name: "Free", price: 0 }] });

    const stored = await Appointments.findById(appointment!._id).lean();
    expect(pick(stored!.acts)).toEqual([{ id: other._id.toString(), name: other.name, price: 25 }]);
  });
});

describe("every practice read shows the stored values after the act is renamed, re-priced and archived", () => {
  it("GET /medical-histories/:id and GET /appointments/:id", async () => {
    const act = await createAct({ price: 80 });
    const { history, appointment } = await appointmentWith([act._id.toString()]);

    await renameRepriceArchive(act._id);
    const page = await historyPage(history._id);
    const one = await getOne(appointment._id);

    expect(page.body.items[0].acts[0]).toMatchObject({ id: act._id.toString(), name: act.name, price: 80, archived: true });
    expect(one.body.acts[0]).toMatchObject({ id: act._id.toString(), name: act.name, price: 80 });
  });
});

describe("legacy entries without stored values", () => {
  /** An appointment stored the old way: act ids only. */
  const legacyAppointment = async (actIds: string[], practiceId = PRACTICE_A) => {
    const history = await createMedicalHistory(practiceId);
    const appointment = await Appointments.create({
      medicalHistoryId: history._id.toString(),
      practiceId,
      startsAt: new Date("2999-01-01T09:00:00.000Z"),
      endsAt: new Date("2999-01-01T09:30:00.000Z"),
      status: APPOINTMENT_STATUS.BOOKED,
      source: APPOINTMENT_SOURCE.PRACTICE,
      confirmedPrice: 10,
      acts: actIds.map((id) => ({ id })),
    });
    return { history, appointment };
  };

  it("show the act's current values (archived acts too)", async () => {
    const act = await createAct({ price: 15 });
    const { history, appointment } = await legacyAppointment([act._id.toString()]);
    await changeAct(act._id, { name: `Current ${unique()}`, price: 16 });
    await archiveAct(act._id);
    const current = (await request(app).get(`${ACTS}/${act._id}`).set("Authorization", as.DOCTOR())).body;

    const one = await getOne(appointment._id);
    const page = await historyPage(history._id);

    expect(one.body.acts[0]).toMatchObject({ name: current.name, price: 16 });
    expect(page.body.items[0].acts[0]).toMatchObject({ name: current.name, price: 16 });
  });

  it("never show another practice's act, and an entry whose act is gone keeps only what it stores", async () => {
    const foreign = await createAct({ practiceId: PRACTICE_B, price: 5 });
    const gone = fakeObjectId();
    const { history, appointment } = await legacyAppointment([foreign._id.toString(), gone]);

    const one = await getOne(appointment._id);
    const page = await historyPage(history._id);

    for (const acts of [one.body.acts, page.body.items[0].acts]) {
      expect(acts[0]).not.toHaveProperty("name");
      expect(acts[0]).not.toHaveProperty("price");
      expect(acts[1]).not.toHaveProperty("name");
    }
  });

  it("an appointment with such an entry can still be saved without losing it", async () => {
    const gone = fakeObjectId();
    const { appointment } = await legacyAppointment([gone]);

    const response = await patch(appointment._id, { acts: [{ id: gone, teeth: "11" }], notes: "Still here" });

    expect(response.status).toBe(200);
    const stored = await Appointments.findById(appointment._id).lean();
    expect(stored!.acts).toEqual([expect.objectContaining({ id: gone, teeth: "11" })]);
  });
});

describe("online bookings and the patient's view", () => {
  const TZ = "Africa/Tunis";
  const day = (offset: number) => formatLocalDate(parseLocalDate(localDateOf(new Date(), TZ))! + offset);
  const PATIENT = { fullName: "Amira Ben Salah", birthDate: "1990-04-17", phoneNumber: "+216 71 123 456" };

  const bookablePractice = async () => {
    const id = new Types.ObjectId().toString();
    const doctor = newDoctorId();
    const header = bearer(tokenInPractice(doctorRole, id, { userId: doctor, email: `d-${unique()}@example.test` }));
    await request(app).put(`${BASE}/booking-settings`).set("Authorization", header).send({
      timezone: TZ,
      slotMinutes: 30,
      horizonDays: 60,
      minNoticeMinutes: 0,
      cancellationDeadlineHours: 24,
      onlineBookingEnabled: true,
    });
    await request(app)
      .put(`${BASE}/availability/mine`)
      .set("Authorization", header)
      .send({
        rules: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: "09:00", endTime: "11:00" })),
      });
    const act = await createAct({
      practiceId: id,
      bookableOnline: true,
      durationMinutes: 30,
      price: 45,
      name: `Check-up ${unique()}`,
    });
    return { id, doctor, header, act };
  };

  it("the practice's online list, the booking itself and the patient's list keep the booked act, with the patient's exact keys", async () => {
    const practice = await bookablePractice();
    const userId = fakeObjectId();
    const account = bearer(tokenForRole(userRole, { userId, email: `p-${unique()}@example.test`, emailConfirmed: true }));
    const booked = await request(app)
      .post(`${BASE}/bookings`)
      .set("Authorization", account)
      .send({ doctorId: practice.doctor, actId: practice.act._id.toString(), startsAt: `${day(2)}T08:00:00.000Z`, patient: PATIENT });
    expect(booked.status).toBe(201);

    // A practice-entered appointment in a record linked to the account.
    const history = await createMedicalHistory(practice.id);
    expect(
      (await request(app)
        .post(`${APPOINTMENTS}/${booked.body.id}/link`)
        .set("Authorization", practice.header)
        .send({ medicalHistoryId: history._id.toString() })).status
    ).toBe(200);
    const entered = await createAct({ practiceId: practice.id, price: 120, name: `Root canal ${unique()}` });
    expect(
      (await post(history._id, newAppointment([entered._id.toString()], { startsAt: `${day(5)}T08:00:00.000Z` }), practice.header)).status
    ).toBe(201);

    await renameRepriceArchive(practice.act._id, practice.header);
    await renameRepriceArchive(entered._id, practice.header);

    const onlineList = await request(app).get(`${APPOINTMENTS}/online`).set("Authorization", practice.header);
    const one = await getOne(booked.body.id, practice.header);
    const mine = await request(app).get(`${BASE}/bookings/mine`).set("Authorization", account);

    expect(onlineList.body.items[0].acts[0]).toMatchObject({ name: practice.act.name, price: 45 });
    expect(one.body.acts[0]).toMatchObject({ name: practice.act.name, price: 45 });
    expect(mine.status).toBe(200);
    const byPrice = new Map(
      mine.body.items.map((item: { acts: { name: string; price: number }[] }) => [item.acts[0].price, item])
    );
    expect(byPrice.get(45)).toMatchObject({ acts: [{ name: practice.act.name, price: 45 }] });
    expect(byPrice.get(120)).toMatchObject({ acts: [{ name: entered.name, price: 120 }], linkedRecord: true });
    for (const item of mine.body.items) {
      expect(Object.keys(item).sort()).toEqual([...PATIENT_APPOINTMENT_KEYS].sort());
      expect(Object.keys(item.acts[0]).sort()).toEqual(["name", "price"]);
    }
    expect(JSON.stringify(mine.body)).not.toContain("Renamed");
  });
});
