import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import Appointments from "models/appointments";
import {
  app,
  as,
  BASE,
  createAct,
  createAppointment,
  createMedicalHistory,
  fieldPaths,
  FUTURE_START,
  newAppointment,
  request,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const APPOINTMENTS = `${BASE}/appointments`;

const post = (medicalHistoryId: string, body: unknown) =>
  request(app)
    .post(`${APPOINTMENTS}/${medicalHistoryId}`)
    .set("Authorization", as.DOCTOR())
    .send(body as object);

const patch = (id: unknown, body: unknown) =>
  request(app)
    .patch(`${APPOINTMENTS}/${String(id)}`)
    .set("Authorization", as.DOCTOR())
    .send(body as object);

const MINUTE = 60 * 1000;

/** The appointments stored in a medical history. */
const storedIn = (medicalHistoryId: unknown) =>
  Appointments.find({ medicalHistoryId: String(medicalHistoryId) }).lean();

describe("POST /appointments/:medicalHistoryId", () => {
  it("creates the appointment in the medical history of the path", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    const response = await post(
      history._id.toString(),
      newAppointment([act._id.toString()])
    );

    expect(response.status).toBe(201);
    const stored = await storedIn(history._id);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({
      medicalHistoryId: history._id.toString(),
      startsAt: new Date(FUTURE_START),
      confirmedPrice: 120,
      paymentStatus: PAYMENT_STATUS.PENDING,
      source: APPOINTMENT_SOURCE.PRACTICE,
      acts: [expect.objectContaining({ id: act._id.toString(), teeth: "11" })],
    });
    expect(stored[0]).not.toHaveProperty("date");
  });

  it("ends 30 minutes after the start when no end is sent", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    await post(history._id.toString(), newAppointment([act._id.toString()]));

    const [stored] = await storedIn(history._id);
    expect(stored.endsAt).toEqual(new Date(Date.parse(FUTURE_START) + 30 * MINUTE));
  });

  it("keeps the end that is sent", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();
    const endsAt = new Date(Date.parse(FUTURE_START) + 90 * MINUTE).toISOString();

    await post(
      history._id.toString(),
      newAppointment([act._id.toString()], { endsAt })
    );

    const [stored] = await storedIn(history._id);
    expect(stored.endsAt).toEqual(new Date(endsAt));
  });

  it("is BOOKED by default when it starts in the future", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    await post(history._id.toString(), newAppointment([act._id.toString()]));

    const [stored] = await storedIn(history._id);
    expect(stored.status).toBe(APPOINTMENT_STATUS.BOOKED);
  });

  it("is COMPLETED by default when it started in the past", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    await post(
      history._id.toString(),
      newAppointment([act._id.toString()], { startsAt: "2001-02-03T10:00:00.000Z" })
    );

    const [stored] = await storedIn(history._id);
    expect(stored.status).toBe(APPOINTMENT_STATUS.COMPLETED);
  });

  it("keeps the status that is sent", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    await post(
      history._id.toString(),
      newAppointment([act._id.toString()], { status: APPOINTMENT_STATUS.CANCELLED })
    );

    const [stored] = await storedIn(history._id);
    expect(stored.status).toBe(APPOINTMENT_STATUS.CANCELLED);
  });

  it("is always made by the practice: source is not writable", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    const response = await post(
      history._id.toString(),
      newAppointment([act._id.toString()], { source: APPOINTMENT_SOURCE.ONLINE })
    );

    expect(response.status).toBe(201);
    const [stored] = await storedIn(history._id);
    expect(stored.source).toBe(APPOINTMENT_SOURCE.PRACTICE);
  });

  it("accepts a price sent as a numeric string", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    const response = await post(
      history._id.toString(),
      newAppointment([act._id.toString()], { confirmedPrice: "80" })
    );

    expect(response.status).toBe(201);
  });

  it("answers 422 when an act id is an array (as the dashboard sent it)", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();
    const body = newAppointment([], {
      acts: [{ id: [act._id.toString()] }],
    });

    const response = await post(history._id.toString(), body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain("acts[0].id");
  });

  it("answers 404 when the medical history does not exist", async () => {
    const act = await createAct();

    const response = await post(fakeObjectId(), newAppointment([act._id.toString()]));

    expect(response.status).toBe(404);
    expect(await Appointments.countDocuments({ notes: "orphan" })).toBe(0);
  });

  it("creates nothing when the medical history does not exist", async () => {
    const act = await createAct();
    const before = await Appointments.countDocuments();

    await post(fakeObjectId(), newAppointment([act._id.toString()]));

    expect(await Appointments.countDocuments()).toBe(before);
  });

  it("answers 422 naming the act when it does not exist", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    const response = await post(
      history._id.toString(),
      newAppointment([act._id.toString(), fakeObjectId()])
    );

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["acts[1].id"]);
  });

  it("stores the id, the teeth and the act's own name and price, never values from the body", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    const other = fakeObjectId();
    await post(
      history._id.toString(),
      newAppointment([], {
        acts: [{ id: act._id.toString(), name: "spoofed", price: 0 }],
        medicalHistoryId: other,
      })
    );

    const [appointment] = await storedIn(history._id);
    expect(appointment.acts[0]).toMatchObject({ id: act._id.toString(), name: act.name, price: act.price });
    expect(await Appointments.exists({ medicalHistoryId: other })).toBeNull();
  });

  it.each([
    ["startsAt is missing", { startsAt: undefined }, "startsAt"],
    ["startsAt is not a date", { startsAt: "tomorrow" }, "startsAt"],
    ["endsAt is not a date", { endsAt: "later" }, "endsAt"],
    ["endsAt is the start", { endsAt: FUTURE_START }, "endsAt"],
    [
      "endsAt is before the start",
      { endsAt: new Date(Date.parse(FUTURE_START) - MINUTE).toISOString() },
      "endsAt",
    ],
    ["status is unknown", { status: "MAYBE" }, "status"],
    ["status is not a string", { status: 1 }, "status"],
    ["the old date is sent", { date: FUTURE_START }, "date"],
    ["paymentStatus is missing", { paymentStatus: undefined }, "paymentStatus"],
    ["paymentStatus is unknown", { paymentStatus: "LATER" }, "paymentStatus"],
    ["acts is missing", { acts: undefined }, "acts"],
    ["acts is empty", { acts: [] }, "acts"],
    ["an act is not an object", { acts: ["x"] }, "acts[0]"],
    ["an act id is not an id", { acts: [{ id: "x" }] }, "acts[0].id"],
    ["teeth is not a string", { acts: [{ id: fakeObjectId(), teeth: 11 }] }, "acts[0].teeth"],
    ["confirmedPrice is missing", { confirmedPrice: undefined }, "confirmedPrice"],
    ["confirmedPrice is negative", { confirmedPrice: -1 }, "confirmedPrice"],
    ["confirmedPrice is an array", { confirmedPrice: [1] }, "confirmedPrice"],
    ["notes is not a string", { notes: 5 }, "notes"],
  ])("answers 422 naming the field when %s", async (_case, change, field) => {
    const history = await createMedicalHistory();
    const act = await createAct();

    const response = await post(
      history._id.toString(),
      newAppointment([act._id.toString()], change)
    );

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });

  it("says why an end before the start is refused", async () => {
    const history = await createMedicalHistory();

    const response = await post(
      history._id.toString(),
      newAppointment([fakeObjectId()], { endsAt: "2001-01-01T00:00:00.000Z" })
    );

    const endsAtError = response.body.fields.find(
      (field: { path: string }) => field.path === "endsAt"
    );
    expect(endsAtError).toMatchObject({
      type: "field",
      location: "body",
      msg: "End must be after the start",
    });
  });

  it("answers 422 naming medicalHistoryId when it is not an id", async () => {
    const response = await post("nope", newAppointment([fakeObjectId()]));

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain("medicalHistoryId");
  });
});

describe("GET /appointments/:id", () => {
  it("answers the appointment", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    const response = await request(app)
      .get(`${APPOINTMENTS}/${appointment._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      _id: appointment._id.toString(),
      medicalHistoryId: history._id.toString(),
      startsAt: FUTURE_START,
      endsAt: new Date(Date.parse(FUTURE_START) + 30 * MINUTE).toISOString(),
      status: APPOINTMENT_STATUS.BOOKED,
      source: APPOINTMENT_SOURCE.PRACTICE,
    });
    expect(response.body).not.toHaveProperty("date");
  });

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .get(`${APPOINTMENTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(404);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const response = await request(app)
      .get(`${APPOINTMENTS}/nope`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});

describe("PATCH /appointments/:id", () => {
  it("updates the fields sent", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    const response = await request(app)
      .patch(`${APPOINTMENTS}/${appointment._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ paymentStatus: PAYMENT_STATUS.PAID, confirmedPrice: 99 });

    expect(response.status).toBe(200);
    expect(await Appointments.findById(appointment._id).lean()).toMatchObject({
      paymentStatus: PAYMENT_STATUS.PAID,
      confirmedPrice: 99,
      notes: appointment.notes,
    });
  });

  it("replaces the acts with existing ones", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());
    const other = await createAct();

    const response = await request(app)
      .patch(`${APPOINTMENTS}/${appointment._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ acts: [{ id: other._id.toString() }] });

    expect(response.status).toBe(200);
    const stored = await Appointments.findById(appointment._id).lean();
    expect(stored!.acts.map((act) => act.id)).toEqual([other._id.toString()]);
  });

  it("keeps the duration when only the start changes", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString(), {
      endsAt: new Date(Date.parse(FUTURE_START) + 45 * MINUTE),
    });
    const startsAt = "2999-12-02T14:00:00.000Z";

    const response = await patch(appointment._id, { startsAt });

    expect(response.status).toBe(200);
    expect(await Appointments.findById(appointment._id).lean()).toMatchObject({
      startsAt: new Date(startsAt),
      endsAt: new Date(Date.parse(startsAt) + 45 * MINUTE),
    });
  });

  it("takes the end that is sent with a new start", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());
    const startsAt = "2999-12-02T14:00:00.000Z";
    const endsAt = "2999-12-02T16:00:00.000Z";

    await patch(appointment._id, { startsAt, endsAt });

    expect(await Appointments.findById(appointment._id).lean()).toMatchObject({
      startsAt: new Date(startsAt),
      endsAt: new Date(endsAt),
    });
  });

  it("moves only the end when only the end is sent", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());
    const endsAt = new Date(Date.parse(FUTURE_START) + 60 * MINUTE).toISOString();

    const response = await patch(appointment._id, { endsAt });

    expect(response.status).toBe(200);
    expect(await Appointments.findById(appointment._id).lean()).toMatchObject({
      startsAt: new Date(FUTURE_START),
      endsAt: new Date(endsAt),
    });
  });

  it("answers 422 naming endsAt when the end alone is not after the stored start", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    const response = await patch(appointment._id, { endsAt: FUTURE_START });

    expect(response.status).toBe(422);
    expect(response.body.fields).toEqual([
      expect.objectContaining({
        path: "endsAt",
        location: "body",
        msg: "End must be after the start",
      }),
    ]);
    expect((await Appointments.findById(appointment._id).lean())!.endsAt).toEqual(
      appointment.endsAt
    );
  });

  it("answers 422 naming endsAt when the new start and end are in the wrong order", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    const response = await patch(appointment._id, {
      startsAt: "2999-12-02T14:00:00.000Z",
      endsAt: "2999-12-02T13:00:00.000Z",
    });

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["endsAt"]);
  });

  it("changes the status", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    const response = await patch(appointment._id, {
      status: APPOINTMENT_STATUS.NO_SHOW,
    });

    expect(response.status).toBe(200);
    expect((await Appointments.findById(appointment._id).lean())!.status).toBe(
      APPOINTMENT_STATUS.NO_SHOW
    );
  });

  it("never changes the source or the medical history", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    const response = await patch(appointment._id, {
      source: APPOINTMENT_SOURCE.ONLINE,
      medicalHistoryId: fakeObjectId(),
      notes: "Moved notes",
    });

    expect(response.status).toBe(200);
    expect(await Appointments.findById(appointment._id).lean()).toMatchObject({
      source: APPOINTMENT_SOURCE.PRACTICE,
      medicalHistoryId: history._id.toString(),
      notes: "Moved notes",
    });
  });

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .patch(`${APPOINTMENTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR())
      .send({ notes: "ghost" });

    expect(response.status).toBe(404);
  });

  it("answers 404 for a new start on an id that matches nothing", async () => {
    const response = await patch(fakeObjectId(), { startsAt: FUTURE_START });

    expect(response.status).toBe(404);
  });

  it("does not let the body inject update operators", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    await request(app)
      .patch(`${APPOINTMENTS}/${appointment._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ $unset: { startsAt: 1 } });

    expect((await Appointments.findById(appointment._id).lean())!.startsAt).toEqual(
      appointment.startsAt
    );
  });

  it.each([
    ["an act id is an array", { acts: [{ id: [fakeObjectId()] }] }, "acts[0].id"],
    ["an act does not exist", { acts: [{ id: fakeObjectId() }] }, "acts[0].id"],
    ["paymentStatus is unknown", { paymentStatus: "SOON" }, "paymentStatus"],
    ["startsAt is not a date", { startsAt: "x" }, "startsAt"],
    ["endsAt is not a date", { endsAt: "x" }, "endsAt"],
    ["status is unknown", { status: "GONE" }, "status"],
    ["the old date is sent", { date: FUTURE_START }, "date"],
    ["confirmedPrice is not a number", { confirmedPrice: "free" }, "confirmedPrice"],
  ])("answers 422 naming the field when %s", async (_case, body, field) => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    const response = await request(app)
      .patch(`${APPOINTMENTS}/${appointment._id}`)
      .set("Authorization", as.DOCTOR())
      .send(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
  });
});

describe("DELETE /appointments/:id", () => {
  it("deletes the appointment, which leaves its medical history's list", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    const response = await request(app)
      .delete(`${APPOINTMENTS}/${appointment._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(await Appointments.exists({ _id: appointment._id })).toBeNull();
    const list = await request(app)
      .get(`${BASE}/medical-histories/${history._id}`)
      .set("Authorization", as.DOCTOR());
    expect(list.body.totalCount).toBe(0);
  });

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .delete(`${APPOINTMENTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(404);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const response = await request(app)
      .delete(`${APPOINTMENTS}/nope`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
  });
});
