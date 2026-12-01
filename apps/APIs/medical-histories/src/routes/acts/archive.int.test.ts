/**
 * Archive instead of delete for acts (build step 6b): DELETE /acts/:id
 * archives, GET /acts lists active or archived acts, POST /acts/:id/restore
 * restores, names are unique among active acts only, and an archived act is
 * kept by what refers to it but cannot be chosen again (appointments, online
 * booking, the public booking routes).
 */
import { doctorRole, userRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { bearer, fakeObjectId, tokenForRole, tokenInPractice } from "@nizar-repo/route-protection/testing";
import Acts from "models/acts";
import Appointments from "models/appointments";
import { Types } from "mongoose";
import { restoreNameTakenMessage } from "services/acts";
import {
  app,
  as,
  BASE,
  createAct,
  createMedicalHistory,
  fieldPaths,
  newAct,
  newAppointment,
  newDoctorId,
  PRACTICE_B,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it, vi } from "vitest";

import { formatLocalDate, localDateOf, parseLocalDate } from "helpers/slots";

useTestDatabase();
// Several requests per test, some through the booking set-up; far from the 5 s default.
vi.setConfig({ testTimeout: 20_000 });

const ACTS = `${BASE}/acts`;
const APPOINTMENTS = `${BASE}/appointments`;

const archive = (id: unknown, header = as.DOCTOR()) =>
  request(app).delete(`${ACTS}/${id}`).set("Authorization", header);
const restore = (id: unknown, header = as.DOCTOR()) =>
  request(app).post(`${ACTS}/${id}/restore`).set("Authorization", header);
const list = (query: Record<string, unknown> = {}, header = as.DOCTOR()) =>
  request(app).get(ACTS).query({ limit: 100, ...query }).set("Authorization", header);
const namesIn = (body: { items: { name: string }[] }) => body.items.map((act) => act.name);

describe("DELETE /acts/:id archives", () => {
  it("keeps the act with its values and marks it archived", async () => {
    const act = await createAct({ price: 70 });

    const response = await archive(act._id);

    expect(response.status).toBe(200);
    expect(await Acts.countDocuments({ _id: act._id })).toBe(1);
    expect(await Acts.findById(act._id).lean()).toMatchObject({
      name: act.name,
      price: 70,
      description: act.description,
      archived: true,
    });
  });

  it("is idempotent: a second archive answers 200 and keeps the first archivedAt", async () => {
    const act = await createAct();
    await archive(act._id);
    const first = (await Acts.findById(act._id).lean())!.archivedAt;

    const again = await archive(act._id);

    expect(again.status).toBe(200);
    const stored = await Acts.findById(act._id).lean();
    expect(stored!.archived).toBe(true);
    expect(stored!.archivedAt).toEqual(first);
  });

  it("answers 404 for an unknown id and for another practice's act, which stays active", async () => {
    const act = await createAct();

    const unknown = await archive(fakeObjectId());
    const foreign = await archive(act._id, as.DOCTOR(PRACTICE_B));

    expect(unknown.status).toBe(404);
    expect(foreign.status).toBe(404);
    expect(foreign.body.message).toBe(unknown.body.message);
    expect(await Acts.findById(act._id).lean()).toMatchObject({ archived: false });
  });

  it("leaves the appointments that use the act untouched", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();
    const created = await request(app)
      .post(`${APPOINTMENTS}/${history._id}`)
      .set("Authorization", as.DOCTOR())
      .send(newAppointment([act._id.toString()]));
    expect(created.status).toBe(201);
    const before = await Appointments.findOne({ medicalHistoryId: history._id.toString() }).lean();

    await archive(act._id);

    const after = await Appointments.findById(before!._id).lean();
    expect(after!.acts).toEqual(before!.acts);
  });
});

describe("GET /acts with archived", () => {
  it("lists the active acts by default and the archived ones with archived=true", async () => {
    const tag = unique();
    const active = await createAct({ name: `Active ${tag}` });
    const archived = await createAct({ name: `Archived ${tag}` });
    await archive(archived._id);

    const byDefault = await list({ keyword: tag });
    const explicitFalse = await list({ keyword: tag, archived: "false" });
    const onlyArchived = await list({ keyword: tag, archived: "true" });

    expect(namesIn(byDefault.body)).toEqual([active.name]);
    expect(byDefault.body.totalCount).toBe(1);
    expect(namesIn(explicitFalse.body)).toEqual([active.name]);
    expect(namesIn(onlyArchived.body)).toEqual([archived.name]);
    expect(onlyArchived.body.totalCount).toBe(1);
    expect(onlyArchived.body.items[0]).toMatchObject({ archived: true });
  });

  it("never lists another practice's archived acts", async () => {
    const tag = unique();
    const foreign = await createAct({ name: `Foreign ${tag}`, practiceId: PRACTICE_B });
    await archive(foreign._id, as.DOCTOR(PRACTICE_B));

    const response = await list({ keyword: tag, archived: "true" });

    expect(response.body.items).toEqual([]);
  });

  it.each([
    ["another word", "yes"],
    ["a number", "1"],
    ["a repeated parameter", ["true", "false"]],
    ["an empty value", ""],
  ])("answers 422 naming archived for %s", async (_case, value) => {
    const response = await list({ archived: value });

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["archived"]);
  });

  it("still answers an archived act by id, with its flag", async () => {
    const act = await createAct();
    await archive(act._id);

    const response = await request(app).get(`${ACTS}/${act._id}`).set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ name: act.name, archived: true });
  });

  it("answers archived: false by id for an act stored before the flag existed", async () => {
    const id = new Types.ObjectId();
    await Acts.collection.insertOne({
      _id: id,
      name: `Legacy ${unique()}`,
      price: 10,
      description: "Old",
      practiceId: (await createAct()).practiceId,
    });

    const response = await request(app).get(`${ACTS}/${id}`).set("Authorization", as.DOCTOR());

    expect(response.body.archived).toBe(false);
  });
});

describe("POST /acts/:id/restore", () => {
  it("restores an archived act, which is listed again", async () => {
    const act = await createAct();
    await archive(act._id);

    const response = await restore(act._id);

    expect(response.status).toBe(200);
    const stored = await Acts.findById(act._id).lean();
    expect(stored!.archived).toBe(false);
    expect(stored).not.toHaveProperty("archivedAt");
    expect(namesIn((await list({ keyword: act.name })).body)).toEqual([act.name]);
  });

  it("is idempotent for an act that is not archived", async () => {
    const act = await createAct();

    const response = await restore(act._id);

    expect(response.status).toBe(200);
    expect(await Acts.findById(act._id).lean()).toMatchObject({ archived: false });
  });

  it("answers 409 with a clear message when an active act already has the name, and changes nothing", async () => {
    const name = `Scaling ${unique()}`;
    const old = await createAct({ name });
    await archive(old._id);
    const created = await request(app).post(ACTS).set("Authorization", as.DOCTOR()).send(newAct({ name }));
    expect(created.status).toBe(201);

    const response = await restore(old._id);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(restoreNameTakenMessage(name));
    expect(await Acts.findById(old._id).lean()).toMatchObject({ archived: true });
  });

  it("restores once the active namesake is archived or renamed", async () => {
    const name = `Filling ${unique()}`;
    const old = await createAct({ name });
    await archive(old._id);
    const replacement = await createAct({ name });
    expect((await restore(old._id)).status).toBe(409);

    await request(app)
      .patch(`${ACTS}/${replacement._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ name: `${name} (new)` });
    const response = await restore(old._id);

    expect(response.status).toBe(200);
  });

  it("answers 404 for an unknown id and 422 for a malformed one", async () => {
    expect((await restore(fakeObjectId())).status).toBe(404);
    const malformed = await restore("nope");
    expect(malformed.status).toBe(422);
    expect(fieldPaths(malformed.body)).toEqual(["id"]);
  });

  it("is refused to an account without WRITE on acts", async () => {
    const act = await createAct({ archived: true });

    const response = await restore(act._id, as.USER());

    expect(response.status).toBe(403);
    expect(await Acts.findById(act._id).lean()).toMatchObject({ archived: true });
  });
});

describe("names are unique among active acts only", () => {
  it("lets a new act take the name of an archived one, and several archived acts share a name", async () => {
    const name = `Crown ${unique()}`;
    const first = await createAct({ name });
    await archive(first._id);
    const second = await request(app).post(ACTS).set("Authorization", as.DOCTOR()).send(newAct({ name }));
    expect(second.status).toBe(201);
    const secondId = (await Acts.findOne({ name, archived: false }).lean())!._id;
    expect((await archive(secondId)).status).toBe(200);

    const third = await request(app).post(ACTS).set("Authorization", as.DOCTOR()).send(newAct({ name }));

    expect(third.status).toBe(201);
    expect(await Acts.countDocuments({ name })).toBe(3);
    expect(await Acts.countDocuments({ name, archived: false })).toBe(1);
  });

  it("still refuses two active acts with one name (400 naming name)", async () => {
    const name = `Inlay ${unique()}`;
    await createAct({ name });

    const response = await request(app).post(ACTS).set("Authorization", as.DOCTOR()).send(newAct({ name }));

    expect(response.status).toBe(400);
    expect(fieldPaths(response.body)).toEqual(["name"]);
  });

  it("lets an active act be renamed to an archived act's name", async () => {
    const name = `Veneer ${unique()}`;
    const archived = await createAct({ name });
    await archive(archived._id);
    const active = await createAct();

    const response = await request(app)
      .patch(`${ACTS}/${active._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ name });

    expect(response.status).toBe(200);
  });
});

describe("an archived act on appointments", () => {
  const post = (historyId: unknown, body: object) =>
    request(app).post(`${APPOINTMENTS}/${historyId}`).set("Authorization", as.DOCTOR()).send(body);
  const patch = (id: unknown, body: object) =>
    request(app).patch(`${APPOINTMENTS}/${id}`).set("Authorization", as.DOCTOR()).send(body);

  it("cannot be put on a new appointment (422 naming acts[n].id, as an unknown act)", async () => {
    const history = await createMedicalHistory();
    const active = await createAct();
    const archived = await createAct();
    await archive(archived._id);

    const response = await post(history._id, newAppointment([active._id.toString(), archived._id.toString()]));
    const unknown = await post(history._id, newAppointment([fakeObjectId()]));

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["acts[1].id"]);
    expect(response.body.fields[0].msg).toBe(unknown.body.fields[0].msg);
    expect(await Appointments.countDocuments({ medicalHistoryId: history._id.toString() })).toBe(0);
  });

  it("cannot be added to an existing appointment", async () => {
    const history = await createMedicalHistory();
    const active = await createAct();
    const archived = await createAct();
    await archive(archived._id);
    await post(history._id, newAppointment([active._id.toString()]));
    const appointment = await Appointments.findOne({ medicalHistoryId: history._id.toString() }).lean();

    const response = await patch(appointment!._id, {
      acts: [{ id: active._id.toString() }, { id: archived._id.toString() }],
    });

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["acts[1].id"]);
    expect((await Appointments.findById(appointment!._id).lean())!.acts).toHaveLength(1);
  });

  it("stays on an appointment that already has it, through an unrelated update and when its acts are sent again", async () => {
    const history = await createMedicalHistory();
    const act = await createAct({ price: 55 });
    const other = await createAct({ price: 20 });
    await post(history._id, newAppointment([act._id.toString()]));
    const appointment = await Appointments.findOne({ medicalHistoryId: history._id.toString() }).lean();
    await archive(act._id);

    const notes = await patch(appointment!._id, { notes: "Follow-up planned" });
    const sameActs = await patch(appointment!._id, {
      acts: [{ id: act._id.toString(), teeth: "36" }, { id: other._id.toString() }],
    });

    expect(notes.status).toBe(200);
    expect(sameActs.status).toBe(200);
    const stored = await Appointments.findById(appointment!._id).lean();
    expect(stored!.acts).toEqual([
      expect.objectContaining({ id: act._id.toString(), teeth: "36", name: act.name, price: 55 }),
      expect.objectContaining({ id: other._id.toString(), name: other.name, price: 20 }),
    ]);
  });
});

describe("an archived act and online booking", () => {
  const TZ = "Africa/Tunis";
  const day = (offset: number) => formatLocalDate(parseLocalDate(localDateOf(new Date(), TZ))! + offset);

  /** A practice taking online bookings every day 09:00-11:00 local, with two bookable acts. */
  const bookablePractice = async () => {
    const practiceId = new Types.ObjectId().toString();
    const doctorId = newDoctorId();
    const header = bearer(tokenInPractice(doctorRole, practiceId, { userId: doctorId }));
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
    const kept = await createAct({ practiceId, bookableOnline: true, durationMinutes: 30, name: `Check-up ${unique()}` });
    const archived = await createAct({ practiceId, bookableOnline: true, durationMinutes: 30, name: `Whitening ${unique()}` });
    expect((await archive(archived._id, header)).status).toBe(200);
    return { doctorId, kept, archived };
  };

  it("is absent from the public booking information, and its slots and its booking answer as an unknown act", async () => {
    const { doctorId, kept, archived } = await bookablePractice();
    const account = bearer(tokenForRole(userRole, { userId: fakeObjectId(), email: `p-${unique()}@example.test`, emailConfirmed: true }));

    const info = await request(app).get(`${BASE}/public/doctors/${doctorId}/booking-info`);
    const slots = await request(app)
      .get(`${BASE}/public/doctors/${doctorId}/slots`)
      .query({ actId: archived._id.toString(), from: day(2), days: "1" });
    const unknownSlots = await request(app)
      .get(`${BASE}/public/doctors/${doctorId}/slots`)
      .query({ actId: fakeObjectId(), from: day(2), days: "1" });
    const booking = await request(app)
      .post(`${BASE}/bookings`)
      .set("Authorization", account)
      .send({
        doctorId,
        actId: archived._id.toString(),
        startsAt: `${day(2)}T08:00:00.000Z`,
        patient: { fullName: "Amira Ben Salah", birthDate: "1990-04-17", phoneNumber: "+216 71 123 456" },
      });

    expect(info.status).toBe(200);
    expect(info.body.acts.map((act: { id: string }) => act.id)).toEqual([kept._id.toString()]);
    expect(slots.status).toBe(unknownSlots.status);
    expect(slots.body.message).toBe(unknownSlots.body.message);
    expect(booking.status).toBe(404);
    expect(booking.body.message).toBe("Booking not available");
    expect(await Appointments.countDocuments({ reasonActId: archived._id.toString() })).toBe(0);
  });

  it("is bookable again once restored", async () => {
    const { doctorId, archived } = await bookablePractice();
    const practiceHeader = bearer(
      tokenInPractice(doctorRole, (await Acts.findById(archived._id).lean())!.practiceId, { userId: doctorId })
    );

    expect((await restore(archived._id, practiceHeader)).status).toBe(200);
    const info = await request(app).get(`${BASE}/public/doctors/${doctorId}/booking-info`);

    expect(info.body.acts.map((act: { id: string }) => act.id)).toContain(archived._id.toString());
  });
});
