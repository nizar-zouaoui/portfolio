import { PAYMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import {
  app,
  as,
  BASE,
  createAct,
  createAppointment,
  createMedicalHistory,
  fieldPaths,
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

describe("POST /appointments/:medicalHistoryId", () => {
  it("creates the appointment and links it to the medical history", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    const response = await post(
      history._id.toString(),
      newAppointment([act._id.toString()])
    );

    expect(response.status).toBe(201);
    const stored = await MedicalHistories.findById(history._id).lean();
    expect(stored!.appointmentIds).toHaveLength(1);
    const appointment = await Appointments.findById(stored!.appointmentIds[0]).lean();
    expect(appointment).toMatchObject({
      confirmedPrice: 120,
      paymentStatus: PAYMENT_STATUS.PENDING,
      acts: [expect.objectContaining({ id: act._id.toString(), teeth: "11" })],
    });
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

  it("stores only the id and teeth of each act", async () => {
    const history = await createMedicalHistory();
    const act = await createAct();

    await post(
      history._id.toString(),
      newAppointment([], {
        acts: [{ id: act._id.toString(), name: "spoofed", price: 0 }],
        medicalHistoryId: fakeObjectId(),
      })
    );

    const stored = await MedicalHistories.findById(history._id).lean();
    const appointment = await Appointments.findById(stored!.appointmentIds[0]).lean();
    expect(appointment!.acts[0]).not.toHaveProperty("name");
    expect(appointment).not.toHaveProperty("medicalHistoryId");
  });

  it.each([
    ["date is missing", { date: undefined }, "date"],
    ["date is not a date", { date: "tomorrow" }, "date"],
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

  it("says Invalid Date, not Invalid Birth Date, for a bad date", async () => {
    const history = await createMedicalHistory();

    const response = await post(
      history._id.toString(),
      newAppointment([fakeObjectId()], { date: "nope" })
    );

    const dateError = response.body.fields.find(
      (field: { path: string }) => field.path === "date"
    );
    expect(dateError.msg).toBe("Invalid Date");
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
    expect(response.body).toMatchObject({ _id: appointment._id.toString() });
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

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .patch(`${APPOINTMENTS}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR())
      .send({ notes: "ghost" });

    expect(response.status).toBe(404);
  });

  it("does not let the body inject update operators", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    await request(app)
      .patch(`${APPOINTMENTS}/${appointment._id}`)
      .set("Authorization", as.DOCTOR())
      .send({ $unset: { date: 1 } });

    expect((await Appointments.findById(appointment._id).lean())!.date).toEqual(
      appointment.date
    );
  });

  it.each([
    ["an act id is an array", { acts: [{ id: [fakeObjectId()] }] }, "acts[0].id"],
    ["an act does not exist", { acts: [{ id: fakeObjectId() }] }, "acts[0].id"],
    ["paymentStatus is unknown", { paymentStatus: "SOON" }, "paymentStatus"],
    ["date is not a date", { date: "x" }, "date"],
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
  it("deletes the appointment and unlinks it from its medical history", async () => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());

    const response = await request(app)
      .delete(`${APPOINTMENTS}/${appointment._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(await Appointments.exists({ _id: appointment._id })).toBeNull();
    expect((await MedicalHistories.findById(history._id).lean())!.appointmentIds).toEqual(
      []
    );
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
