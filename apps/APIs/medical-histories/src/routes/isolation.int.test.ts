/**
 * Practice isolation of the medical-histories API (build step 2b): a member
 * of practice B never reads, lists, counts, changes or deletes an act, a
 * medical history or an appointment of practice A, through any route,
 * filter, sort, search, count or join; cross-references stay inside the
 * practice; a token without a practice gets 403. Another practice's document
 * is answered exactly like a missing one.
 */
import { fakeObjectId } from "@nizar-repo/route-protection/testing";
import Acts from "models/acts";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { Types } from "mongoose";
import {
  app,
  as,
  BASE,
  createAct,
  createAppointment,
  createMedicalHistory,
  fieldPaths,
  FUTURE_START,
  newAct,
  newAppointment,
  PRACTICE_A,
  PRACTICE_B,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { describe, expect, it } from "vitest";

useTestDatabase();

const ACTS = `${BASE}/acts`;
const HISTORIES = `${BASE}/medical-histories`;
const APPOINTMENTS = `${BASE}/appointments`;

/** An error body without its timestamp, to compare two errors. */
const withoutTimestamp = (body: Record<string, unknown>) => {
  const { timestamp: _timestamp, ...rest } = body;
  return rest;
};

/** Practice A's data: a history with one appointment and its act. */
const practiceAData = async () => {
  const history = await createMedicalHistory(PRACTICE_A);
  const { appointment, act } = await createAppointment(history._id.toString());
  return { history, appointment, act };
};

describe("acts", () => {
  describe("GET /acts", () => {
    it("lists, searches and counts only the caller's practice", async () => {
      const tag = `Iso ${unique()}`;
      await createAct({ name: `${tag} one` });
      await createAct({ name: `${tag} two`, practiceId: PRACTICE_B });

      const fromB = await request(app)
        .get(ACTS)
        .query({ keyword: tag })
        .set("Authorization", as.DOCTOR(PRACTICE_B));

      expect(fromB.status).toBe(200);
      expect(fromB.body).toMatchObject({ totalCount: 1, totalPages: 1 });
      expect(fromB.body.items).toEqual([
        expect.objectContaining({ name: `${tag} two`, practiceId: PRACTICE_B }),
      ]);
    });

    it("answers an empty page and zero counts when only another practice matches", async () => {
      const tag = `Iso ${unique()}`;
      await createAct({ name: `${tag} only in A` });

      const response = await request(app)
        .get(ACTS)
        .query({ keyword: tag, practiceId: PRACTICE_A })
        .set("Authorization", as.GOD(PRACTICE_B));

      expect(response.body).toMatchObject({ items: [], totalCount: 0, totalPages: 0 });
    });

    it("never pages or sorts in another practice's acts", async () => {
      const tag = `Iso ${unique()}`;
      for (const [name, price] of [["b", 30], ["c", 10], ["a", 20]] as const)
        await createAct({ name: `${tag} ${name}`, price, practiceId: PRACTICE_B });
      await createAct({ name: `${tag} a0`, price: 15 });

      const page = (pageNumber: number) =>
        request(app)
          .get(ACTS)
          .query({ keyword: tag, limit: 2, page: pageNumber, "sort-field": "price", "sort-direction": "asc" })
          .set("Authorization", as.DOCTOR(PRACTICE_B));
      const [first, second] = [await page(1), await page(2)];

      expect(first.body).toMatchObject({ totalCount: 3, totalPages: 2 });
      expect([...first.body.items, ...second.body.items].map((act: { price: number }) => act.price)).toEqual([
        10, 20, 30,
      ]);
    });
  });

  describe("GET /acts/:id", () => {
    it("answers another practice's act exactly like a missing one", async () => {
      const act = await createAct();

      const foreign = await request(app).get(`${ACTS}/${act._id}`).set("Authorization", as.DOCTOR(PRACTICE_B));
      const missing = await request(app).get(`${ACTS}/${fakeObjectId()}`).set("Authorization", as.DOCTOR(PRACTICE_B));

      expect(foreign.status).toBe(404);
      expect(foreign.body.message).toBe("Act not found");
      expect(withoutTimestamp(foreign.body)).toEqual(withoutTimestamp(missing.body));
    });

    it("answers 404 to GOD of another practice", async () => {
      const act = await createAct();

      const response = await request(app).get(`${ACTS}/${act._id}`).set("Authorization", as.GOD(PRACTICE_B));

      expect(response.status).toBe(404);
    });
  });

  describe("PATCH /acts/:id", () => {
    it("answers 404 for another practice's act and changes nothing", async () => {
      const act = await createAct();
      const before = await Acts.findById(act._id).lean();

      const response = await request(app)
        .patch(`${ACTS}/${act._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B))
        .send({ name: "Taken over", price: 1 });

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Act not found");
      expect(await Acts.findById(act._id).lean()).toEqual(before);
    });

    it("never moves an act to another practice through the body", async () => {
      const act = await createAct();

      const response = await request(app)
        .patch(`${ACTS}/${act._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_A))
        .send({ price: 99, practiceId: PRACTICE_B });

      expect(response.status).toBe(200);
      expect(await Acts.findById(act._id).lean()).toMatchObject({ price: 99, practiceId: PRACTICE_A });
    });

    it("allows a name another practice uses and refuses one the same practice uses", async () => {
      const name = `Iso ${unique()}`;
      await createAct({ name, practiceId: PRACTICE_B });
      const sameName = `Iso ${unique()}`;
      await createAct({ name: sameName });
      const act = await createAct();

      const toOtherPractices = await request(app)
        .patch(`${ACTS}/${act._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_A))
        .send({ name });
      const toOwnPractices = await request(app)
        .patch(`${ACTS}/${act._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_A))
        .send({ name: sameName });

      expect(toOtherPractices.status).toBe(200);
      expect(toOwnPractices.status).toBe(400);
      expect(fieldPaths(toOwnPractices.body)).toEqual(["name"]);
    });
  });

  describe("DELETE /acts/:id", () => {
    it("answers 404 for another practice's act and neither deletes nor archives it", async () => {
      const act = await createAct();

      const response = await request(app).delete(`${ACTS}/${act._id}`).set("Authorization", as.GOD(PRACTICE_B));

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Act not found");
      expect(await Acts.findById(act._id).lean()).toMatchObject({ archived: false });
    });
  });

  describe("POST /acts/:id/restore", () => {
    it("answers 404 for another practice's archived act and leaves it archived", async () => {
      const act = await createAct({ archived: true, archivedAt: new Date() });

      const response = await request(app)
        .post(`${ACTS}/${act._id}/restore`)
        .set("Authorization", as.GOD(PRACTICE_B));

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Act not found");
      expect(await Acts.findById(act._id).lean()).toMatchObject({ archived: true });
    });
  });

  describe("POST /acts", () => {
    it("stamps the caller's practice and ignores a practiceId in the body", async () => {
      const body = { ...newAct(), practiceId: PRACTICE_A };

      const response = await request(app).post(ACTS).set("Authorization", as.DOCTOR(PRACTICE_B)).send(body);

      expect(response.status).toBe(201);
      expect((await Acts.findOne({ name: body.name }).lean())!.practiceId).toBe(PRACTICE_B);
    });

    it("allows the same name in two practices", async () => {
      const body = newAct();

      const inA = await request(app).post(ACTS).set("Authorization", as.DOCTOR(PRACTICE_A)).send(body);
      const inB = await request(app).post(ACTS).set("Authorization", as.DOCTOR(PRACTICE_B)).send(body);

      expect([inA.status, inB.status]).toEqual([201, 201]);
      expect(await Acts.countDocuments({ name: body.name })).toBe(2);
    });

    it("still refuses the same name twice in one practice, naming only name", async () => {
      const body = newAct();
      await request(app).post(ACTS).set("Authorization", as.DOCTOR(PRACTICE_A)).send(body);
      await request(app).post(ACTS).set("Authorization", as.DOCTOR(PRACTICE_B)).send(body);

      const response = await request(app).post(ACTS).set("Authorization", as.DOCTOR(PRACTICE_B)).send(body);

      expect(response.status).toBe(400);
      expect(fieldPaths(response.body)).toEqual(["name"]);
      expect(JSON.stringify(response.body)).not.toContain("practiceId");
      expect(JSON.stringify(response.body)).not.toContain(PRACTICE_A);
    });
  });
});

describe("medical histories", () => {
  describe("POST /medical-histories", () => {
    it("stamps the caller's practice and ignores a practiceId in the body", async () => {
      const response = await request(app)
        .post(HISTORIES)
        .set("Authorization", as.DOCTOR(PRACTICE_B))
        .send({ practiceId: PRACTICE_A });

      expect(response.status).toBe(201);
      expect((await MedicalHistories.findById(response.text).lean())!.practiceId).toBe(PRACTICE_B);
    });
  });

  describe("GET /medical-histories/:id", () => {
    it("answers another practice's history exactly like a missing one, without its appointments", async () => {
      const { history, appointment } = await practiceAData();

      const foreign = await request(app)
        .get(`${HISTORIES}/${history._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B));
      const missing = await request(app)
        .get(`${HISTORIES}/${fakeObjectId()}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B));

      expect(foreign.status).toBe(404);
      expect(foreign.body.message).toBe("MedicalHistory not found");
      expect(withoutTimestamp(foreign.body)).toEqual(withoutTimestamp(missing.body));
      expect(JSON.stringify(foreign.body)).not.toContain(appointment._id.toString());
    });

    it("answers 404 to GOD of another practice", async () => {
      const { history } = await practiceAData();

      const response = await request(app)
        .get(`${HISTORIES}/${history._id}`)
        .set("Authorization", as.GOD(PRACTICE_B));

      expect(response.status).toBe(404);
    });

    it("lists and counts only the practice's appointments of the history", async () => {
      const history = await createMedicalHistory(PRACTICE_B);
      await createAppointment(history._id.toString(), { practiceId: PRACTICE_B });
      // Inconsistent data that must still not leak: an appointment of
      // practice A that names B's history.
      await createAppointment(history._id.toString(), { practiceId: PRACTICE_A });

      const response = await request(app)
        .get(`${HISTORIES}/${history._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B));

      expect(response.body).toMatchObject({ totalCount: 1, totalPages: 1 });
      expect(response.body.items.map((item: { practiceId: string }) => item.practiceId)).toEqual([PRACTICE_B]);
    });

    it("never joins the data of another practice's act into an appointment", async () => {
      const history = await createMedicalHistory(PRACTICE_B);
      const ownAct = await createAct({ practiceId: PRACTICE_B, name: `Own ${unique()}`, price: 40 });
      const foreignAct = await createAct({ name: `Secret ${unique()}`, price: 777.25, description: "A's own" });
      // Written past the API (which refuses it): B's appointment naming A's act.
      await Appointments.collection.insertOne({
        practiceId: PRACTICE_B,
        medicalHistoryId: history._id.toString(),
        startsAt: new Date(FUTURE_START),
        endsAt: new Date(new Date(FUTURE_START).getTime() + 30 * 60 * 1000),
        status: "BOOKED",
        source: "PRACTICE",
        paymentStatus: "PENDING",
        confirmedPrice: 40,
        acts: [
          { _id: new Types.ObjectId(), id: ownAct._id.toString(), teeth: "11" },
          { _id: new Types.ObjectId(), id: foreignAct._id.toString(), teeth: "12" },
        ],
      });

      const response = await request(app)
        .get(`${HISTORIES}/${history._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B));

      expect(response.status).toBe(200);
      const [own, foreign] = response.body.items[0].acts;
      expect(own).toMatchObject({ id: ownAct._id.toString(), name: ownAct.name, price: 40, teeth: "11" });
      expect(foreign).toEqual({ _id: expect.any(String), id: foreignAct._id.toString(), teeth: "12" });
      const text = JSON.stringify(response.body);
      expect(text).not.toContain(foreignAct.name);
      expect(text).not.toContain("A's own");
      // A price with decimals: "777" alone can occur inside a random id.
      expect(text).not.toContain("777.25");
    });
  });

  describe("DELETE /medical-histories/:id", () => {
    it("answers 404 for another practice's history and deletes nothing", async () => {
      const { history } = await practiceAData();

      const response = await request(app)
        .delete(`${HISTORIES}/${history._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B));

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("MedicalHistory not found");
      expect(await MedicalHistories.exists({ _id: history._id })).not.toBeNull();
    });
  });
});

describe("appointments", () => {
  describe("POST /appointments/:medicalHistoryId", () => {
    it("answers 404 under another practice's medical history and creates nothing", async () => {
      const historyOfA = await createMedicalHistory(PRACTICE_A);
      const actOfB = await createAct({ practiceId: PRACTICE_B });
      const before = await Appointments.countDocuments();

      const foreign = await request(app)
        .post(`${APPOINTMENTS}/${historyOfA._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B))
        .send(newAppointment([actOfB._id.toString()]));
      const missing = await request(app)
        .post(`${APPOINTMENTS}/${fakeObjectId()}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B))
        .send(newAppointment([actOfB._id.toString()]));

      expect(foreign.status).toBe(404);
      expect(foreign.body.message).toBe("MedicalHistory not found");
      expect(withoutTimestamp(foreign.body)).toEqual(withoutTimestamp(missing.body));
      expect(await Appointments.countDocuments()).toBe(before);
    });

    it("answers 422 Act not found for an act of another practice and creates nothing", async () => {
      const history = await createMedicalHistory(PRACTICE_B);
      const actOfA = await createAct();
      const actOfB = await createAct({ practiceId: PRACTICE_B });

      const response = await request(app)
        .post(`${APPOINTMENTS}/${history._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B))
        .send(newAppointment([actOfB._id.toString(), actOfA._id.toString()]));

      expect(response.status).toBe(422);
      expect(response.body.fields).toEqual([
        expect.objectContaining({ path: "acts[1].id", msg: "Act not found" }),
      ]);
      expect(await Appointments.countDocuments({ medicalHistoryId: history._id.toString() })).toBe(0);
    });

    it("stamps the caller's practice and ignores practiceId in the body", async () => {
      const history = await createMedicalHistory(PRACTICE_B);
      const act = await createAct({ practiceId: PRACTICE_B });

      const response = await request(app)
        .post(`${APPOINTMENTS}/${history._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B))
        .send({ ...newAppointment([act._id.toString()]), practiceId: PRACTICE_A });

      expect(response.status).toBe(201);
      const stored = await Appointments.findOne({ medicalHistoryId: history._id.toString() }).lean();
      expect(stored!.practiceId).toBe(PRACTICE_B);
    });
  });

  describe("GET /appointments/:id", () => {
    it("answers another practice's appointment exactly like a missing one", async () => {
      const { appointment } = await practiceAData();

      const foreign = await request(app)
        .get(`${APPOINTMENTS}/${appointment._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B));
      const missing = await request(app)
        .get(`${APPOINTMENTS}/${fakeObjectId()}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B));

      expect(foreign.status).toBe(404);
      expect(foreign.body.message).toBe("Appointment not found");
      expect(withoutTimestamp(foreign.body)).toEqual(withoutTimestamp(missing.body));
    });

    it("answers 404 to GOD of another practice", async () => {
      const { appointment } = await practiceAData();

      const response = await request(app)
        .get(`${APPOINTMENTS}/${appointment._id}`)
        .set("Authorization", as.GOD(PRACTICE_B));

      expect(response.status).toBe(404);
    });
  });

  describe("PATCH /appointments/:id", () => {
    it.each([
      ["a note", { notes: "Taken over" }],
      ["a new start (the duration branch)", { startsAt: "2999-12-02T09:00:00.000Z" }],
      ["a new end", { endsAt: "2999-12-01T11:00:00.000Z" }],
    ])("answers 404 for another practice's appointment and changes nothing (%s)", async (_case, body) => {
      const { appointment } = await practiceAData();
      const before = await Appointments.findById(appointment._id).lean();

      const response = await request(app)
        .patch(`${APPOINTMENTS}/${appointment._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B))
        .send(body);

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Appointment not found");
      expect(await Appointments.findById(appointment._id).lean()).toEqual(before);
    });

    it("answers 422 Act not found for an act of another practice and changes nothing", async () => {
      const history = await createMedicalHistory(PRACTICE_B);
      const { appointment } = await createAppointment(history._id.toString(), { practiceId: PRACTICE_B });
      const actOfA = await createAct();
      const before = await Appointments.findById(appointment._id).lean();

      const response = await request(app)
        .patch(`${APPOINTMENTS}/${appointment._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_B))
        .send({ acts: [{ id: actOfA._id.toString() }] });

      expect(response.status).toBe(422);
      expect(fieldPaths(response.body)).toEqual(["acts[0].id"]);
      expect(await Appointments.findById(appointment._id).lean()).toEqual(before);
    });

    it("never moves an appointment to another practice or history through the body", async () => {
      const { history, appointment } = await practiceAData();

      const response = await request(app)
        .patch(`${APPOINTMENTS}/${appointment._id}`)
        .set("Authorization", as.DOCTOR(PRACTICE_A))
        .send({ notes: "Moved?", practiceId: PRACTICE_B, medicalHistoryId: fakeObjectId() });

      expect(response.status).toBe(200);
      expect(await Appointments.findById(appointment._id).lean()).toMatchObject({
        notes: "Moved?",
        practiceId: PRACTICE_A,
        medicalHistoryId: history._id.toString(),
      });
    });
  });

  describe("GET /appointments/calendar", () => {
    const FROM = "2997-06-01T00:00:00.000Z";
    const TO = "2997-06-08T00:00:00.000Z";
    const inRange = "2997-06-03T09:00:00.000Z";

    /** One appointment of each practice in the same range; the range of each answer. */
    const bothPractices = async () => {
      const historyA = await createMedicalHistory(PRACTICE_A);
      const historyB = await createMedicalHistory(PRACTICE_B);
      const { appointment: ofA } = await createAppointment(historyA._id.toString(), { startsAt: inRange });
      const { appointment: ofB } = await createAppointment(historyB._id.toString(), {
        startsAt: inRange,
        practiceId: PRACTICE_B,
      });
      return { ofA: ofA._id.toString(), ofB: ofB._id.toString(), historyA: historyA._id.toString() };
    };

    it.each(["DOCTOR", "GOD"] as const)("answers a %s only its own practice's appointments", async (role) => {
      const { ofA, ofB } = await bothPractices();

      const fromB = await request(app)
        .get(`${APPOINTMENTS}/calendar`)
        .query({ from: FROM, to: TO })
        .set("Authorization", as[role](PRACTICE_B));
      const fromA = await request(app)
        .get(`${APPOINTMENTS}/calendar`)
        .query({ from: FROM, to: TO })
        .set("Authorization", as[role](PRACTICE_A));

      expect(fromB.status).toBe(200);
      const idsOfB = fromB.body.items.map((item: { _id: string }) => item._id);
      expect(idsOfB).toContain(ofB);
      expect(idsOfB).not.toContain(ofA);
      const idsOfA = fromA.body.items.map((item: { _id: string }) => item._id);
      expect(idsOfA).toContain(ofA);
      expect(idsOfA).not.toContain(ofB);
    });

    it("never reads a practice, history or id from the query", async () => {
      const { ofA, historyA } = await bothPractices();

      const response = await request(app)
        .get(`${APPOINTMENTS}/calendar`)
        .query({
          from: FROM,
          to: TO,
          practiceId: PRACTICE_A,
          medicalHistoryId: historyA,
          id: ofA,
          _id: ofA,
          "practiceId[$ne]": "x",
        })
        .set("Authorization", as.DOCTOR(PRACTICE_B));

      expect(response.status).toBe(200);
      expect(response.text).not.toContain(ofA);
      expect(response.text).not.toContain(historyA);
      expect(response.text).not.toContain(PRACTICE_A);
    });

    it("answers an empty list when only another practice has appointments in the range", async () => {
      const history = await createMedicalHistory(PRACTICE_A);
      await createAppointment(history._id.toString(), { startsAt: "2997-07-03T09:00:00.000Z" });

      const response = await request(app)
        .get(`${APPOINTMENTS}/calendar`)
        .query({ from: "2997-07-01T00:00:00.000Z", to: "2997-07-08T00:00:00.000Z" })
        .set("Authorization", as.GOD(PRACTICE_B));

      expect(response.body).toEqual({
        from: "2997-07-01T00:00:00.000Z",
        to: "2997-07-08T00:00:00.000Z",
        items: [],
        truncated: false,
      });
    });
  });

  describe("DELETE /appointments/:id", () => {
    it("answers 404 for another practice's appointment and deletes nothing", async () => {
      const { appointment } = await practiceAData();

      const response = await request(app)
        .delete(`${APPOINTMENTS}/${appointment._id}`)
        .set("Authorization", as.GOD(PRACTICE_B));

      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Appointment not found");
      expect(await Appointments.exists({ _id: appointment._id })).not.toBeNull();
    });
  });
});

describe("a token without a practice", () => {
  const id = fakeObjectId();
  const routes: ["get" | "post" | "patch" | "delete", string][] = [
    ["get", ACTS],
    ["post", ACTS],
    ["get", `${ACTS}/${id}`],
    ["patch", `${ACTS}/${id}`],
    ["delete", `${ACTS}/${id}`],
    ["post", HISTORIES],
    ["get", `${HISTORIES}/${id}`],
    ["delete", `${HISTORIES}/${id}`],
    ["delete", `${HISTORIES}/${id}/link`],
    ["post", `${APPOINTMENTS}/${id}`],
    ["get", `${APPOINTMENTS}/${id}`],
    ["patch", `${APPOINTMENTS}/${id}`],
    ["delete", `${APPOINTMENTS}/${id}`],
    ["post", `${APPOINTMENTS}/${id}/link`],
    ["get", `${APPOINTMENTS}/calendar`],
  ];

  describe.each(["DOCTOR", "GOD"] as const)("of a %s", (role) => {
    it.each(routes)("gets 403 No practice on %s %s", async (method, path) => {
      const response = await request(app)
        [method](path)
        .set("Authorization", as[role](null))
        .send(newAct());

      expect(response.status).toBe(403);
      expect(response.body.message).toBe("No practice");
    });
  });

  it("writes, changes and deletes nothing", async () => {
    const { history, appointment, act } = await practiceAData();
    const snapshot = async () => ({
      acts: await Acts.find().sort({ _id: 1 }).lean(),
      histories: await MedicalHistories.find().sort({ _id: 1 }).lean(),
      appointments: await Appointments.find().sort({ _id: 1 }).lean(),
    });
    const before = await snapshot();

    const no = as.GOD(null);
    await request(app).post(ACTS).set("Authorization", no).send(newAct());
    await request(app).patch(`${ACTS}/${act._id}`).set("Authorization", no).send({ price: 1 });
    await request(app).delete(`${ACTS}/${act._id}`).set("Authorization", no);
    await request(app).post(HISTORIES).set("Authorization", no).send({});
    await request(app).delete(`${HISTORIES}/${history._id}`).set("Authorization", no);
    await request(app)
      .post(`${APPOINTMENTS}/${history._id}`)
      .set("Authorization", no)
      .send(newAppointment([act._id.toString()]));
    await request(app).patch(`${APPOINTMENTS}/${appointment._id}`).set("Authorization", no).send({ notes: "x" });
    await request(app).delete(`${APPOINTMENTS}/${appointment._id}`).set("Authorization", no);
    await request(app)
      .post(`${APPOINTMENTS}/${appointment._id}/link`)
      .set("Authorization", no)
      .send({ medicalHistoryId: history._id.toString() });
    await request(app).delete(`${HISTORIES}/${history._id}/link`).set("Authorization", no);

    expect(await snapshot()).toEqual(before);
  });
});
