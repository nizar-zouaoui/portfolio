import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { createServiceToken } from "@nizar-repo/route-protection";
import { bearer, fakeObjectId } from "@nizar-repo/route-protection/testing";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { Types } from "mongoose";
import {
  HISTORY_HAS_APPOINTMENTS_MESSAGE,
  HISTORY_IS_LINKED_MESSAGE,
} from "services/medical-histories";
import {
  app,
  as,
  BASE,
  createAppointment,
  createMedicalHistory,
  fieldPaths,
  PRACTICE_A,
  PRACTICE_B,
  request,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const HISTORIES = `${BASE}/medical-histories`;

describe("POST /medical-histories", () => {
  it("creates an empty medical history and answers its id", async () => {
    const response = await request(app)
      .post(HISTORIES)
      .set("Authorization", as.DOCTOR())
      .send({});

    expect(response.status).toBe(201);
    expect(response.text).toMatch(/^[0-9a-f]{24}$/);
    expect(
      await MedicalHistories.exists({ _id: response.text, practiceId: PRACTICE_A })
    ).not.toBeNull();
  });

  it("accepts the service token the patients API sends, in the practice it carries", async () => {
    const token = createServiceToken(
      "patients",
      [{ accessPrivilege: ACCESS_PRIVILEGE.WRITE, resource: RESOURCE.MEDICAL_HISTORIES }],
      { practiceId: PRACTICE_B }
    );

    const response = await request(app)
      .post(HISTORIES)
      .set("Authorization", bearer(token))
      .send({});

    expect(response.status).toBe(201);
    const stored = await MedicalHistories.findById(response.text).lean();
    expect(stored!.practiceId).toBe(PRACTICE_B);
  });

  it("answers 403 No practice to a service token minted without a practice", async () => {
    const token = createServiceToken("patients", [
      { accessPrivilege: ACCESS_PRIVILEGE.WRITE, resource: RESOURCE.MEDICAL_HISTORIES },
    ]);

    const response = await request(app)
      .post(HISTORIES)
      .set("Authorization", bearer(token))
      .send({});

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("No practice");
    expect(await MedicalHistories.countDocuments({ practiceId: null })).toBe(0);
  });

  it("stores no appointment list, even when an older caller sends one", async () => {
    const response = await request(app)
      .post(HISTORIES)
      .set("Authorization", as.DOCTOR())
      .send({ appointmentIds: [fakeObjectId()] });

    expect(response.status).toBe(201);
    const stored = await MedicalHistories.collection.findOne({
      _id: new Types.ObjectId(response.text),
    });
    expect(stored).not.toHaveProperty("appointmentIds");
  });
});

describe("GET /medical-histories/:id", () => {
  it("answers a page of appointments with their acts filled in", async () => {
    const history = await createMedicalHistory();
    const { act } = await createAppointment(history._id.toString());

    const response = await request(app)
      .get(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      totalCount: 1,
      totalPages: 1,
      currentPage: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
    expect(response.body.items[0].acts[0]).toMatchObject({
      id: act._id.toString(),
      name: act.name,
      price: act.price,
      teeth: "11",
    });
  });

  it("answers zeros for a medical history without appointments", async () => {
    const history = await createMedicalHistory();

    const response = await request(app)
      .get(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      items: [],
      totalCount: 0,
      totalPages: 0,
      currentPage: 1,
      hasNextPage: false,
      hasPreviousPage: false,
      link: null,
    });
  });

  it("answers each appointment with its times, status and source, and no date", async () => {
    const history = await createMedicalHistory();
    await createAppointment(history._id.toString(), {
      startsAt: "2026-03-01T10:00:00.000Z",
      endsAt: "2026-03-01T10:45:00.000Z",
      status: "NO_SHOW",
    });

    const response = await request(app)
      .get(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.body.items[0]).toMatchObject({
      medicalHistoryId: history._id.toString(),
      startsAt: "2026-03-01T10:00:00.000Z",
      endsAt: "2026-03-01T10:45:00.000Z",
      status: "NO_SHOW",
      source: "PRACTICE",
    });
    expect(response.body.items[0]).not.toHaveProperty("date");
    expect(response.body.items[0]).not.toHaveProperty("actObjectIds");
    expect(response.body.items[0]).not.toHaveProperty("populatedActs");
  });

  it("lists only the appointments whose medicalHistoryId is this history", async () => {
    const history = await createMedicalHistory();
    const other = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString());
    await createAppointment(other._id.toString());
    await createAppointment(other._id.toString());

    const response = await request(app)
      .get(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.body.totalCount).toBe(1);
    expect(response.body.items.map((item: { _id: string }) => item._id)).toEqual([
      appointment._id.toString(),
    ]);
  });

  it("sorts by start, newest first, by default", async () => {
    const history = await createMedicalHistory();
    for (const day of ["02", "03", "01"]) {
      await createAppointment(history._id.toString(), {
        startsAt: `2026-03-${day}T10:00:00.000Z`,
      });
    }

    const response = await request(app)
      .get(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.body.items.map((item: { startsAt: string }) => item.startsAt)).toEqual([
      "2026-03-03T10:00:00.000Z",
      "2026-03-02T10:00:00.000Z",
      "2026-03-01T10:00:00.000Z",
    ]);
  });

  it("paginates and sorts the appointments by start", async () => {
    const history = await createMedicalHistory();
    for (const day of ["01", "02", "03"]) {
      await createAppointment(history._id.toString(), {
        startsAt: `2026-03-${day}T10:00:00.000Z`,
      });
    }

    const response = await request(app)
      .get(`${HISTORIES}/${history._id}`)
      .query({ limit: 2, page: 1, "sort-field": "startsAt", "sort-direction": "asc" })
      .set("Authorization", as.DOCTOR());

    expect(response.body).toMatchObject({ totalCount: 3, totalPages: 2, hasNextPage: true });
    expect(response.body.items.map((item: { startsAt: string }) => item.startsAt)).toEqual([
      "2026-03-01T10:00:00.000Z",
      "2026-03-02T10:00:00.000Z",
    ]);
  });

  it("uses the index on practiceId, medicalHistoryId and startsAt", async () => {
    const indexes = await Appointments.collection.indexes();
    expect(indexes.map((index) => index.key)).toContainEqual({
      practiceId: 1,
      medicalHistoryId: 1,
      startsAt: -1,
    });
  });

  it("answers 404 for a medical history that does not exist", async () => {
    const response = await request(app)
      .get(`${HISTORIES}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(404);
  });

  it.each([
    ["limit is 0", { limit: 0 }, "limit"],
    ["page is 0", { page: 0 }, "page"],
    ["sort-field is not an appointment field", { "sort-field": "acts" }, "sort-field"],
    ["sort-field is the old date", { "sort-field": "date" }, "sort-field"],
  ])("answers 422 naming the parameter when %s", async (_case, query, field) => {
    const history = await createMedicalHistory();

    const response = await request(app)
      .get(`${HISTORIES}/${history._id}`)
      .query(query)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual([field]);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const response = await request(app)
      .get(`${HISTORIES}/nope`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });
});

describe("DELETE /medical-histories/:id", () => {
  it("removes an empty, unlinked medical history (the clean-up after a failed patient creation)", async () => {
    const history = await createMedicalHistory();

    const response = await request(app)
      .delete(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(await MedicalHistories.exists({ _id: history._id })).toBeNull();
  });

  it.each([
    ["a practice-entered appointment", APPOINTMENT_SOURCE.PRACTICE, APPOINTMENT_STATUS.COMPLETED],
    ["a cancelled online booking", APPOINTMENT_SOURCE.ONLINE, APPOINTMENT_STATUS.CANCELLED],
  ])("answers 409 for a history with %s and removes nothing", async (_case, source, status) => {
    const history = await createMedicalHistory();
    const { appointment } = await createAppointment(history._id.toString(), { source, status });

    const response = await request(app)
      .delete(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(HISTORY_HAS_APPOINTMENTS_MESSAGE);
    expect(await MedicalHistories.exists({ _id: history._id })).not.toBeNull();
    expect(await Appointments.findById(appointment._id).lean()).toMatchObject({
      medicalHistoryId: history._id.toString(),
    });
  });

  it("answers 409 for a history linked to an online account, even without appointments, and keeps the link", async () => {
    const history = await MedicalHistories.create({
      practiceId: PRACTICE_A,
      linkedUserId: fakeObjectId(),
      linkedAt: new Date(),
    });

    const response = await request(app)
      .delete(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(HISTORY_IS_LINKED_MESSAGE);
    expect(await MedicalHistories.findById(history._id).lean()).toMatchObject({
      linkedUserId: history.linkedUserId,
    });
  });

  it("removes a history whose link was removed and which has no appointment", async () => {
    const history = await MedicalHistories.create({
      practiceId: PRACTICE_A,
      unlinkedUserId: fakeObjectId(),
    });

    const response = await request(app)
      .delete(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
  });

  it("answers 404 for another practice's empty history and removes nothing", async () => {
    const history = await createMedicalHistory(PRACTICE_B);

    const response = await request(app)
      .delete(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(404);
    expect(await MedicalHistories.exists({ _id: history._id })).not.toBeNull();
  });

  it("answers 404 for an id that matches nothing", async () => {
    const response = await request(app)
      .delete(`${HISTORIES}/${fakeObjectId()}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(404);
  });

  it("answers 422 naming id when it is not an object id", async () => {
    const response = await request(app)
      .delete(`${HISTORIES}/nope`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(422);
  });
});
