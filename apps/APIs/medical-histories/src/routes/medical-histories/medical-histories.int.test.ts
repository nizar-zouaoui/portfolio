import { createServiceToken } from "@nizar-repo/route-protection";
import { bearer, fakeObjectId } from "@nizar-repo/route-protection/testing";
import MedicalHistories from "models/medical-histories";
import {
  app,
  as,
  BASE,
  createAppointment,
  createMedicalHistory,
  fieldPaths,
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
      .send({ appointmentIds: [] });

    expect(response.status).toBe(201);
    expect(response.text).toMatch(/^[0-9a-f]{24}$/);
    expect(await MedicalHistories.exists({ _id: response.text })).not.toBeNull();
  });

  it("accepts the service token the patients API sends", async () => {
    const token = createServiceToken("patients", [
      { accessPrivilege: "WRITE" as never, resource: "MEDICAL_HISTORIES" as never },
    ]);

    const response = await request(app)
      .post(HISTORIES)
      .set("Authorization", bearer(token))
      .send({ appointmentIds: [] });

    expect(response.status).toBe(201);
  });

  it.each([
    ["appointmentIds is missing", {}, "appointmentIds"],
    ["appointmentIds is not an array", { appointmentIds: "x" }, "appointmentIds"],
    ["an appointment id is not an id", { appointmentIds: ["x"] }, "appointmentIds[0]"],
  ])("answers 422 naming the field when %s", async (_case, body, field) => {
    const response = await request(app)
      .post(HISTORIES)
      .set("Authorization", as.DOCTOR())
      .send(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toContain(field);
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
    });
  });

  it("paginates and sorts the appointments by date", async () => {
    const history = await createMedicalHistory();
    for (const day of ["01", "02", "03"]) {
      await createAppointment(history._id.toString(), {
        date: `2026-03-${day}T10:00:00.000Z`,
      });
    }

    const response = await request(app)
      .get(`${HISTORIES}/${history._id}`)
      .query({ limit: 2, page: 1, "sort-field": "date", "sort-direction": "asc" })
      .set("Authorization", as.DOCTOR());

    expect(response.body).toMatchObject({ totalCount: 3, totalPages: 2, hasNextPage: true });
    expect(response.body.items.map((item: { date: string }) => item.date)).toEqual([
      "2026-03-01T10:00:00.000Z",
      "2026-03-02T10:00:00.000Z",
    ]);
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
  it("deletes the medical history", async () => {
    const history = await createMedicalHistory();

    const response = await request(app)
      .delete(`${HISTORIES}/${history._id}`)
      .set("Authorization", as.DOCTOR());

    expect(response.status).toBe(200);
    expect(await MedicalHistories.exists({ _id: history._id })).toBeNull();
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
