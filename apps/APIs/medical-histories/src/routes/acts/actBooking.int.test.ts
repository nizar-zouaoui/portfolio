import Acts from "models/acts";
import Appointments from "models/appointments";
import { Types } from "mongoose";
import {
  app,
  as,
  asDoctor,
  BASE,
  createAct,
  createMedicalHistory,
  fieldPaths,
  newAct,
  newAppointment,
  newDoctorId,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { DURATION_MESSAGE } from "validators/acts";
import { describe, expect, it, vi } from "vitest";

import logger from "helpers/logger";
import { migrateActBookingFields } from "helpers/migrateActBooking";

useTestDatabase();

const findByName = (name: string) => Acts.findOne({ name }).lean();

describe("acts: durationMinutes and bookableOnline", () => {
  it("a duration is required to create an act; bookable defaults to false", async () => {
    const body = newAct({ durationMinutes: 45 });

    expect((await request(app).post(`${BASE}/acts`).set("Authorization", as.DOCTOR()).send(body)).status).toBe(201);

    expect(await findByName(body.name)).toMatchObject({ durationMinutes: 45, bookableOnline: false });
  });

  it.each<[string, Record<string, unknown>]>([
    ["no duration", { durationMinutes: undefined }],
    ["a null duration", { durationMinutes: null }],
    ["an empty duration", { durationMinutes: "" }],
  ])("refuses to create an act with %s (422 naming durationMinutes), and stores nothing", async (_case, overrides) => {
    const body = newAct(overrides);

    const response = await request(app).post(`${BASE}/acts`).set("Authorization", as.DOCTOR()).send(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["durationMinutes"]);
    expect(response.body.fields[0].msg).toBe(DURATION_MESSAGE);
    expect(await findByName(body.name)).toBeNull();
  });

  it("an update may leave the duration out, and keeps it", async () => {
    const act = await createAct({ durationMinutes: 50 });

    const response = await request(app)
      .patch(`${BASE}/acts/${act._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ price: 99 });

    expect(response.status).toBe(200);
    expect(await Acts.findById(act._id).lean()).toMatchObject({ durationMinutes: 50, price: 99 });
  });

  it("an act stored without a duration reads as 30 minutes", async () => {
    const _id = new Types.ObjectId();
    await Acts.collection.insertOne({
      _id,
      name: `Old ${unique()}`,
      price: 10,
      description: "Stored before durations",
      practiceId: (await createAct()).practiceId,
      bookableOnline: false,
      archived: false,
    });

    const response = await request(app).get(`${BASE}/acts/${_id}`).set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(response.body.durationMinutes).toBe(30);
  });

  it("are written on create and answered by GET", async () => {
    const body = newAct({ durationMinutes: 45, bookableOnline: true });
    await request(app).post(`${BASE}/acts`).set("Authorization", as.DOCTOR()).send(body);
    const stored = await findByName(body.name);

    const response = await request(app)
      .get(`${BASE}/acts/${stored!._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.body).toMatchObject({ durationMinutes: 45, bookableOnline: true });
  });

  it("are written by PATCH, one at a time, and the limits are accepted", async () => {
    const act = await createAct();
    const patch = (body: object) =>
      request(app).patch(`${BASE}/acts/${act._id}`).set("Authorization", as.DOCTOR()).send(body);

    expect((await patch({ durationMinutes: 480 })).status).toBe(200);
    expect((await patch({ bookableOnline: true })).status).toBe(200);
    expect(await Acts.findById(act._id).lean()).toMatchObject({ durationMinutes: 480, bookableOnline: true });
    expect((await patch({ durationMinutes: "5" })).status).toBe(200);
    expect((await Acts.findById(act._id).lean())!.durationMinutes).toBe(5);
  });

  it.each<[string, Record<string, unknown>]>([
    ["durationMinutes", { durationMinutes: 4 }],
    ["durationMinutes", { durationMinutes: 481 }],
    ["durationMinutes", { durationMinutes: 30.5 }],
    ["durationMinutes", { durationMinutes: 32 }],
    ["durationMinutes", { durationMinutes: 7 }],
    ["durationMinutes", { durationMinutes: "thirty" }],
    ["durationMinutes", { durationMinutes: [30] }],
    ["bookableOnline", { bookableOnline: "true" }],
    ["bookableOnline", { bookableOnline: 1 }],
  ])("answer 422 naming %s for %j, on create and on update", async (field, overrides) => {
    const created = await request(app)
      .post(`${BASE}/acts`)
      .set("Authorization", as.DOCTOR())
      .send(newAct(overrides));
    const act = await createAct();
    const updated = await request(app)
      .patch(`${BASE}/acts/${act._id}`)
      .set("Authorization", as.DOCTOR())
      .send(overrides);

    expect(created.status).toBe(422);
    expect(fieldPaths(created.body)).toEqual([field]);
    expect(updated.status).toBe(422);
    expect(fieldPaths(updated.body)).toEqual([field]);
    expect(await Acts.findById(act._id).lean()).toMatchObject({ durationMinutes: 30, bookableOnline: false });
  });
});

describe("migrateActBookingFields (start-up)", () => {
  const legacyAct = async (extra: Record<string, unknown> = {}) => {
    const _id = new Types.ObjectId();
    await Acts.collection.insertOne({
      _id,
      name: `Legacy ${unique()}`,
      price: 50,
      description: "Before step 5a",
      practiceId: new Types.ObjectId().toString(),
      ...extra,
    });
    return _id;
  };

  it("gives existing acts 30 minutes and not bookable, keeps set values, deletes nothing, and is idempotent", async () => {
    const plain = await legacyAct();
    const withDuration = await legacyAct({ durationMinutes: 60 });
    const bookable = await legacyAct({ bookableOnline: true });
    const before = await Acts.countDocuments();
    const info = vi.spyOn(logger, "info").mockImplementation(() => undefined);

    const first = await migrateActBookingFields();

    expect(first.durationsSet).toBeGreaterThanOrEqual(2);
    expect(first.bookableFlagsSet).toBeGreaterThanOrEqual(2);
    expect(await Acts.findById(plain).lean()).toMatchObject({ durationMinutes: 30, bookableOnline: false });
    expect(await Acts.findById(withDuration).lean()).toMatchObject({ durationMinutes: 60, bookableOnline: false });
    expect(await Acts.findById(bookable).lean()).toMatchObject({ durationMinutes: 30, bookableOnline: true });
    expect(await Acts.countDocuments()).toBe(before);

    const snapshot = await Acts.collection.find().sort({ _id: 1 }).toArray();
    expect(await migrateActBookingFields()).toEqual({ durationsSet: 0, bookableFlagsSet: 0 });
    expect(await Acts.collection.find().sort({ _id: 1 }).toArray()).toEqual(snapshot);
    expect(info).toHaveBeenLastCalledWith(
      "Act booking migration: 0 durations set to 30 minutes, 0 acts marked not bookable online"
    );
    info.mockRestore();
  });
});

describe("appointments: doctorId", () => {
  const create = async (header: string, extra: Record<string, unknown> = {}) => {
    const history = await createMedicalHistory();
    const act = await createAct();
    const notes = `Note ${unique()}`;
    const response = await request(app)
      .post(`${BASE}/appointments/${history._id}`)
      .set("Authorization", header)
      .send(newAppointment([act._id.toString()], { notes, ...extra }));
    expect(response.status).toBe(201);
    return (await Appointments.findOne({ notes }).lean())!;
  };

  it("is the caller's account id on create, never one from the body", async () => {
    const doctor = newDoctorId();

    const appointment = await create(asDoctor(doctor), { doctorId: newDoctorId() });

    expect(appointment.doctorId).toBe(doctor);
  });

  it("cannot be changed through PATCH", async () => {
    const doctor = newDoctorId();
    const appointment = await create(asDoctor(doctor));

    const response = await request(app)
      .patch(`${BASE}/appointments/${appointment._id}`)
      .set("Authorization", asDoctor(newDoctorId()))
      .send({ doctorId: newDoctorId(), notes: "changed" });

    expect(response.status).toBe(200);
    expect(await Appointments.findById(appointment._id).lean()).toMatchObject({
      doctorId: doctor,
      notes: "changed",
    });
  });

  it("is answered by GET /appointments/:id", async () => {
    const doctor = newDoctorId();
    const appointment = await create(asDoctor(doctor));

    const response = await request(app)
      .get(`${BASE}/appointments/${appointment._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.body.doctorId).toBe(doctor);
  });

  it("the slot query has its index", async () => {
    const keys = (await Appointments.collection.indexes()).map((index) => index.key);

    expect(keys).toContainEqual({ practiceId: 1, status: 1, startsAt: 1 });
  });
});
