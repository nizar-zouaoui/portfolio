/**
 * Linking an online account to a patient record (build step 6a): POST
 * /appointments/:id/link, DELETE /medical-histories/:id/link, POST
 * /bookings/:id/unlink, and what each side sees: GET /appointments/online,
 * GET /medical-histories/:id, GET /bookings/mine, and new bookings going
 * into the linked record by themselves.
 */
import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { doctorRole, userRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { LINKED_ACCOUNT_NOT_CONFIRMED_MESSAGE } from "@nizar-repo/auth-types/security/emailConfirmation";
import { PATIENT_APPOINTMENT_KEYS } from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { createServiceToken } from "@nizar-repo/route-protection";
import {
  bearer,
  fakeObjectId,
  tokenForRole,
  tokenInPractice,
} from "@nizar-repo/route-protection/testing";
import Appointments from "models/appointments";
import MedicalHistories from "models/medical-histories";
import { Types } from "mongoose";
import { attachToLinkedHistory, LINK_MESSAGES } from "services/links";
import {
  app,
  as,
  asDoctor,
  BASE,
  createAct,
  createAppointment,
  createMedicalHistory,
  fieldPaths,
  newDoctorId,
  request,
  unique,
  useTestDatabase,
} from "test/helpers";
import { httpStub } from "test/httpJsonStub";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { formatLocalDate, localDateOf, parseLocalDate } from "helpers/slots";

useTestDatabase();
// Every test books and links through the API several times; far from the 5 s default.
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
const PRIVATE_NOTE = "Private: suspected bruxism, discuss night guard";

type Practice = { id: string; doctor: string; doctorEmail: string; act: string; header: string };

/** A practice with a doctor taking online bookings every day 09:00-11:00 local. */
const newPractice = async (): Promise<Practice> => {
  const id = new Types.ObjectId().toString();
  const doctor = newDoctorId();
  const doctorEmail = `doctor-${unique()}@example.test`;
  const header = bearer(
    tokenInPractice(doctorRole, id, { userId: doctor, email: doctorEmail, emailConfirmed: true })
  );
  await request(app).put(`${BASE}/booking-settings`).set("Authorization", header).send({
    timezone: TZ,
    horizonDays: 60,
    minNoticeMinutes: 0,
    cancellationDeadlineHours: 24,
    onlineBookingEnabled: true,
  });
  await request(app).put(`${BASE}/availability/mine`).set("Authorization", header).send({ rules: everyDay });
  const act = (
    await createAct({ practiceId: id, bookableOnline: true, durationMinutes: 30, price: 45, name: `Check-up ${unique()}` })
  )._id.toString();
  return { id, doctor, doctorEmail, act, header };
};

const newAccount = () => {
  const userId = fakeObjectId();
  const email = `patient-${unique()}@example.test`;
  return { userId, email, auth: bearer(tokenForRole(userRole, { userId, email, emailConfirmed: true })) };
};
type Account = ReturnType<typeof newAccount>;

const book = async (account: Account, practice: Practice, startsAt: string) => {
  const response = await request(app)
    .post(`${BASE}/bookings`)
    .set("Authorization", account.auth)
    .send({ doctorId: practice.doctor, actId: practice.act, startsAt, patient: PATIENT });
  expect(response.status).toBe(201);
  return response.body.id as string;
};

const link = (practice: Practice, bookingId: string, medicalHistoryId: unknown, header = practice.header) =>
  request(app)
    .post(`${BASE}/appointments/${bookingId}/link`)
    .set("Authorization", header)
    .send({ medicalHistoryId });
const unlinkByPractice = (practice: Practice, historyId: string, header = practice.header) =>
  request(app).delete(`${BASE}/medical-histories/${historyId}/link`).set("Authorization", header);
/**
 * The same query, but `before` runs first when it executes: the other
 * request that gets in between two steps of the route under test.
 */
const runningFirst = <R, Q extends { exec: () => Promise<R> }>(query: Q, before: () => Promise<unknown>) => {
  const exec = query.exec.bind(query);
  return Object.assign(query, {
    exec: async () => {
      await before();
      return exec();
    },
  });
};
const unlinkByPatient = (account: Account, appointmentId: string) =>
  request(app).post(`${BASE}/bookings/${appointmentId}/unlink`).set("Authorization", account.auth);
const mine = (account: Account) =>
  request(app).get(`${BASE}/bookings/mine`).set("Authorization", account.auth).query({ limit: 50 });
const online = (practice: Practice, header = practice.header) =>
  request(app).get(`${BASE}/appointments/online`).set("Authorization", header);
const historyPage = (practice: Practice, historyId: string) =>
  request(app).get(`${BASE}/medical-histories/${historyId}`).set("Authorization", practice.header);

const stored = (id: string) => Appointments.findById(id).lean();
const storedHistory = (id: string) => MedicalHistories.findById(id).lean();

/** An error body without its timestamp, to compare two errors. */
const withoutTimestamp = (body: Record<string, unknown>) => {
  const { timestamp: _timestamp, ...rest } = body;
  return rest;
};

/** A record of the practice with one past appointment the doctor entered, with a private note. */
const recordWithPastVisit = async (practice: Practice) => {
  const history = await createMedicalHistory(practice.id);
  const { appointment, act } = await createAppointment(history._id.toString(), {
    practiceId: practice.id,
    doctorId: practice.doctor,
    startsAt: at("08:00", -30),
    status: APPOINTMENT_STATUS.COMPLETED,
    notes: PRIVATE_NOTE,
    confirmedPrice: 70,
  });
  return { historyId: history._id.toString(), visitId: appointment._id.toString(), act };
};

let practice: Practice;

beforeEach(async () => {
  practice = await newPractice();
});

describe("POST /appointments/:id/link", () => {
  it("links the account, puts this booking and the account's other bookings of the practice into the record", async () => {
    const account = newAccount();
    const other = newAccount();
    const elsewhere = await newPractice();
    const first = await book(account, practice, at("08:00"));
    const second = await book(account, practice, at("09:00"));
    const othersBooking = await book(other, practice, at("08:30"));
    const inOtherPractice = await book(account, elsewhere, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);
    const before = Date.now();

    const response = await link(practice, first, historyId);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      medicalHistoryId: historyId,
      linkedAt: expect.any(String),
      attachedAppointments: 2,
    });
    const history = await storedHistory(historyId);
    expect(history).toMatchObject({ linkedUserId: account.userId, linkedBy: practice.doctor });
    expect(history!.linkedAt!.getTime()).toBeGreaterThanOrEqual(before);
    expect((await stored(first))!.medicalHistoryId).toBe(historyId);
    expect((await stored(second))!.medicalHistoryId).toBe(historyId);
    expect((await stored(othersBooking))!.medicalHistoryId).toBeUndefined();
    expect((await stored(inOtherPractice))!.medicalHistoryId).toBeUndefined();
  });

  it("is a no-op when repeated: same answer, nothing changed or moved", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);
    const first = await link(practice, booking, historyId);
    const afterFirst = await storedHistory(historyId);

    const second = await link(practice, booking, historyId, asDoctor(newDoctorId(), practice.id));

    expect(second.status).toBe(200);
    expect(second.body).toEqual({ ...first.body, attachedAppointments: 0 });
    expect(await storedHistory(historyId)).toEqual(afterFirst);
  });

  it("finishes the job when repeated after the bookings were not attached (a failure after the link)", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);
    // As if the call stopped after writing the link and before attaching.
    await MedicalHistories.updateOne(
      { _id: historyId },
      { $set: { linkedUserId: account.userId, linkedAt: new Date(), linkedBy: practice.doctor } }
    );

    const response = await link(practice, booking, historyId);

    expect(response.status).toBe(200);
    expect(response.body.attachedAppointments).toBe(1);
    expect((await stored(booking))!.medicalHistoryId).toBe(historyId);
  });

  describe("refusals (409, one clear message each, nothing changed)", () => {
    const expectConflict = (
      response: { status: number; body: { message?: string } },
      message: string
    ) => {
      expect(response.status).toBe(409);
      expect(response.body.message).toBe(message);
    };

    it("a practice-entered appointment (no account)", async () => {
      const { historyId, visitId } = await recordWithPastVisit(practice);
      const target = await createMedicalHistory(practice.id);

      expectConflict(await link(practice, visitId, target._id.toString()), LINK_MESSAGES.NOT_ONLINE);
      expect((await stored(visitId))!.medicalHistoryId).toBe(historyId);
      expect((await storedHistory(target._id.toString()))!.linkedUserId).toBeUndefined();
    });

    it("a record linked to another account", async () => {
      const owner = newAccount();
      const intruder = newAccount();
      const { historyId } = await recordWithPastVisit(practice);
      expect((await link(practice, await book(owner, practice, at("08:00")), historyId)).status).toBe(200);
      const intruderBooking = await book(intruder, practice, at("09:00"));

      const response = await link(practice, intruderBooking, historyId);

      expectConflict(response, LINK_MESSAGES.RECORD_LINKED_TO_OTHER_ACCOUNT);
      expect((await storedHistory(historyId))!.linkedUserId).toBe(owner.userId);
      expect((await stored(intruderBooking))!.medicalHistoryId).toBeUndefined();
      expect(JSON.stringify(response.body)).not.toContain(owner.userId);
    });

    it("an account already linked to another record of the practice", async () => {
      const account = newAccount();
      const firstRecord = await recordWithPastVisit(practice);
      const secondRecord = await recordWithPastVisit(practice);
      expect((await link(practice, await book(account, practice, at("08:00")), firstRecord.historyId)).status).toBe(200);
      const later = await book(account, practice, at("09:00"));

      const response = await link(practice, later, secondRecord.historyId);

      expectConflict(response, LINK_MESSAGES.BOOKING_IN_OTHER_RECORD);
      // A booking not yet in a record gives the account message.
      await Appointments.updateOne({ _id: later }, { $unset: { medicalHistoryId: "" } });
      expectConflict(
        await link(practice, later, secondRecord.historyId),
        LINK_MESSAGES.ACCOUNT_LINKED_TO_OTHER_RECORD
      );
      expect((await storedHistory(secondRecord.historyId))!.linkedUserId).toBeUndefined();
    });

    it("a booking already in another record", async () => {
      const account = newAccount();
      const booking = await book(account, practice, at("08:00"));
      const first = await recordWithPastVisit(practice);
      const second = await recordWithPastVisit(practice);
      expect((await link(practice, booking, first.historyId)).status).toBe(200);
      expect((await unlinkByPractice(practice, first.historyId)).status).toBe(200);

      const response = await link(practice, booking, second.historyId);

      expectConflict(response, LINK_MESSAGES.BOOKING_IN_OTHER_RECORD);
      expect((await stored(booking))!.medicalHistoryId).toBe(first.historyId);
      expect((await storedHistory(second.historyId))!.linkedUserId).toBeUndefined();
    });
  });

  it("allows one linked record per account in each practice", async () => {
    const account = newAccount();
    const other = await newPractice();
    const here = await recordWithPastVisit(practice);
    const there = await recordWithPastVisit(other);

    const a = await link(practice, await book(account, practice, at("08:00")), here.historyId);
    const b = await link(other, await book(account, other, at("08:00")), there.historyId);

    expect([a.status, b.status]).toEqual([200, 200]);
  });

  it("answers 404 for an unknown booking or record, 422 for malformed ids", async () => {
    const booking = await book(newAccount(), practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);

    const unknownBooking = await link(practice, new Types.ObjectId().toString(), historyId);
    const unknownHistory = await link(practice, booking, new Types.ObjectId().toString());
    const badPath = await link(practice, "nope", historyId);
    const badBody = await link(practice, booking, "nope");
    const injected = await link(practice, booking, { $ne: null });
    const missing = await request(app)
      .post(`${BASE}/appointments/${booking}/link`)
      .set("Authorization", practice.header)
      .send({});

    expect([unknownBooking.status, unknownHistory.status]).toEqual([404, 404]);
    expect(unknownBooking.body.message).toBe("Appointment not found");
    expect(unknownHistory.body.message).toBe("MedicalHistory not found");
    expect([badPath.status, badBody.status, injected.status, missing.status]).toEqual([422, 422, 422, 422]);
    expect(fieldPaths(badPath.body)).toEqual(["id"]);
    expect(fieldPaths(injected.body)).toEqual(["medicalHistoryId"]);
    expect((await storedHistory(historyId))!.linkedUserId).toBeUndefined();
  });

  it("answers 401 without a token, 403 without the privileges, without a practice, or to a service token", async () => {
    const booking = await book(newAccount(), practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);
    const service = bearer(
      createServiceToken(
        "patients",
        [
          { accessPrivilege: ACCESS_PRIVILEGE.WRITE, resource: RESOURCE.MEDICAL_HISTORIES },
          { accessPrivilege: ACCESS_PRIVILEGE.WRITE, resource: RESOURCE.APPOINTMENTS },
        ],
        { practiceId: practice.id }
      )
    );

    const anonymous = await request(app).post(`${BASE}/appointments/${booking}/link`).send({ medicalHistoryId: historyId });
    const user = await link(practice, booking, historyId, as.USER(practice.id));
    const noPractice = await link(practice, booking, historyId, as.DOCTOR(null));
    const byService = await link(practice, booking, historyId, service);

    expect([anonymous.status, user.status, noPractice.status, byService.status]).toEqual([401, 403, 403, 403]);
    expect((await storedHistory(historyId))!.linkedUserId).toBeUndefined();
  });
});

describe("one record per account in a practice, without transactions", () => {
  it("lets exactly one of many simultaneous links of one account to different records succeed", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const records = await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(() => createMedicalHistory(practice.id)));

    const responses = await Promise.all(records.map((record) => link(practice, booking, record._id.toString())));

    expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
    expect(responses.filter((response) => response.status === 409)).toHaveLength(records.length - 1);
    expect(await MedicalHistories.countDocuments({ practiceId: practice.id, linkedUserId: account.userId })).toBe(1);
    const winner = responses.find((response) => response.status === 200)!.body.medicalHistoryId;
    expect((await stored(booking))!.medicalHistoryId).toBe(winner);
  });

  it("is enforced by the database itself: a second linked record of one account in a practice is refused", async () => {
    const userId = fakeObjectId();
    await MedicalHistories.create({ practiceId: practice.id, linkedUserId: userId, linkedAt: new Date() });

    await expect(
      MedicalHistories.create({ practiceId: practice.id, linkedUserId: userId, linkedAt: new Date() })
    ).rejects.toMatchObject({ code: 11000 });
    // Another practice, another account, and records without a link are fine.
    await MedicalHistories.create({ practiceId: new Types.ObjectId().toString(), linkedUserId: userId });
    await MedicalHistories.create({ practiceId: practice.id, linkedUserId: fakeObjectId() });
    await MedicalHistories.create([{ practiceId: practice.id }, { practiceId: practice.id }]);
  });
});

describe("practice isolation", () => {
  it("a doctor of another practice can neither link, unlink nor see the booking or the record", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);
    const other = await newPractice();
    const theirRecord = await createMedicalHistory(other.id);

    const linkMine = await link(other, booking, theirRecord._id.toString());
    const linkTheirs = await link(other, booking, historyId);
    const missing = await link(other, new Types.ObjectId().toString(), theirRecord._id.toString());
    const theirList = await online(other);
    const readRecord = await request(app).get(`${BASE}/medical-histories/${historyId}`).set("Authorization", other.header);

    expect([linkMine.status, linkTheirs.status, readRecord.status]).toEqual([404, 404, 404]);
    expect(withoutTimestamp(linkMine.body)).toEqual(withoutTimestamp(missing.body));
    expect(theirList.body.items).toEqual([]);
    expect((await stored(booking))!.medicalHistoryId).toBeUndefined();
    expect((await storedHistory(historyId))!.linkedUserId).toBeUndefined();

    expect((await link(practice, booking, historyId)).status).toBe(200);
    const unlink = await unlinkByPractice(other, historyId);
    const unlinkMissing = await unlinkByPractice(other, new Types.ObjectId().toString());
    expect(unlink.status).toBe(404);
    expect(withoutTimestamp(unlink.body)).toEqual(withoutTimestamp(unlinkMissing.body));
    expect((await storedHistory(historyId))!.linkedUserId).toBe(account.userId);
  });

  it("a doctor cannot attach the practice's booking to another practice's record, even with valid ids", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const other = await newPractice();
    const foreign = await createMedicalHistory(other.id);
    const missing = await link(practice, booking, new Types.ObjectId().toString());

    const response = await link(practice, booking, foreign._id.toString());

    expect(response.status).toBe(404);
    expect(withoutTimestamp(response.body)).toEqual(withoutTimestamp(missing.body));
    expect((await stored(booking))!.medicalHistoryId).toBeUndefined();
    expect((await storedHistory(foreign._id.toString()))!.linkedUserId).toBeUndefined();
  });
});

describe("later bookings", () => {
  it("go into the linked record at once, only in the practice of the link", async () => {
    const account = newAccount();
    const { historyId } = await recordWithPastVisit(practice);
    expect((await link(practice, await book(account, practice, at("08:00")), historyId)).status).toBe(200);
    const elsewhere = await newPractice();

    const later = await book(account, practice, at("09:00", 3));
    const otherPractice = await book(account, elsewhere, at("09:00", 3));

    expect((await stored(later))!.medicalHistoryId).toBe(historyId);
    expect((await stored(otherPractice))!.medicalHistoryId).toBeUndefined();
    const row = (await online(practice)).body.items.find((item: { _id: string }) => item._id === later);
    expect(row).toMatchObject({ linked: true, medicalHistoryId: historyId });
  });

  it("stay out of any record after the link is removed", async () => {
    const account = newAccount();
    const { historyId } = await recordWithPastVisit(practice);
    expect((await link(practice, await book(account, practice, at("08:00")), historyId)).status).toBe(200);
    expect((await unlinkByPractice(practice, historyId)).status).toBe(200);

    const later = await book(account, practice, at("09:00", 3));

    expect((await stored(later))!.medicalHistoryId).toBeUndefined();
  });
});

describe("what the practice sees", () => {
  it("GET /appointments/online marks linked bookings and gives their record; unlinked ones keep their record", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);

    const before = (await online(practice)).body.items[0];
    await link(practice, booking, historyId);
    const linked = (await online(practice)).body.items[0];
    await unlinkByPractice(practice, historyId);
    const after = (await online(practice)).body.items[0];

    expect(before.linked).toBe(false);
    expect(before).not.toHaveProperty("medicalHistoryId");
    expect(linked).toMatchObject({ linked: true, medicalHistoryId: historyId });
    expect(after).toMatchObject({ linked: false, medicalHistoryId: historyId });
    for (const item of [before, linked, after]) {
      expect(item).not.toHaveProperty("patientUserId");
      expect(item).not.toHaveProperty("linkedUserId");
    }
  });

  it("GET /medical-histories/:id lists the linked online bookings and tells whether the record is linked, never to whom", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId, visitId } = await recordWithPastVisit(practice);

    const unlinked = await historyPage(practice, historyId);
    await link(practice, booking, historyId);
    const linked = await historyPage(practice, historyId);

    expect(unlinked.body.link).toBeNull();
    expect(unlinked.body.items.map((item: { _id: string }) => item._id)).toEqual([visitId]);
    expect(linked.body.link).toEqual({
      linkedAt: expect.any(String),
      accountEmail: account.email,
      linkedByEmail: practice.doctorEmail,
    });
    expect(linked.body.items.map((item: { _id: string }) => item._id).sort()).toEqual([booking, visitId].sort());
    expect(JSON.stringify(linked.body.link)).not.toContain(account.userId);
  });
});

describe("DELETE /medical-histories/:id/link", () => {
  it("removes the link, keeps the appointments in the record, and is idempotent", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);
    await link(practice, booking, historyId);

    const first = await unlinkByPractice(practice, historyId);
    const second = await unlinkByPractice(practice, historyId);

    expect([first.status, second.status]).toEqual([200, 200]);
    expect(first.body).toEqual({ linked: false });
    expect(second.body).toEqual({ linked: false });
    const history = await storedHistory(historyId);
    expect(history).not.toHaveProperty("linkedUserId");
    expect(history).not.toHaveProperty("linkedAt");
    expect(history).not.toHaveProperty("linkedBy");
    expect((await stored(booking))!.medicalHistoryId).toBe(historyId);
    expect((await historyPage(practice, historyId)).body.link).toBeNull();
  });

  it("answers 404 for an unknown record, 422 for a malformed id, 403 to a patient and to a token without a practice", async () => {
    const { historyId } = await recordWithPastVisit(practice);

    const unknown = await unlinkByPractice(practice, new Types.ObjectId().toString());
    const malformed = await unlinkByPractice(practice, "nope");
    const patient = await unlinkByPractice(practice, historyId, newAccount().auth);
    const noPractice = await unlinkByPractice(practice, historyId, as.DOCTOR(null));

    expect([unknown.status, malformed.status, patient.status, noPractice.status]).toEqual([404, 422, 403, 403]);
  });

  it("lets the practice link the account again afterwards, even to another record", async () => {
    const account = newAccount();
    const first = await recordWithPastVisit(practice);
    const second = await recordWithPastVisit(practice);
    await link(practice, await book(account, practice, at("08:00")), first.historyId);
    await unlinkByPractice(practice, first.historyId);

    const response = await link(practice, await book(account, practice, at("09:00")), second.historyId);

    expect(response.status).toBe(200);
    expect((await storedHistory(second.historyId))!.linkedUserId).toBe(account.userId);
  });
});

describe("GET /bookings/mine with a linked record", () => {
  const ids = (response: { body: { items: { id: string }[] } }) => response.body.items.map((item) => item.id);

  it("shows the record's practice-entered appointments only after the link, through the same allow-list", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId, visitId, act } = await recordWithPastVisit(practice);

    const before = await mine(account);
    expect(ids(before)).toEqual([booking]);

    await link(practice, booking, historyId);
    const after = await mine(account);

    expect(ids(after)).toEqual([booking, visitId]);
    for (const item of after.body.items) {
      expect(Object.keys(item).sort()).toEqual([...PATIENT_APPOINTMENT_KEYS]);
      for (const entry of item.acts) expect(Object.keys(entry).sort()).toEqual(["name", "price"]);
    }
    const [own, visit] = after.body.items;
    expect(own).toMatchObject({ linkedRecord: false, canCancel: true, source: APPOINTMENT_SOURCE.ONLINE });
    expect(visit).toMatchObject({
      id: visitId,
      linkedRecord: true,
      source: APPOINTMENT_SOURCE.PRACTICE,
      status: APPOINTMENT_STATUS.COMPLETED,
      canCancel: false,
      cancelUntil: null,
      patientNote: null,
      doctorId: practice.doctor,
      confirmedPrice: 70,
      acts: [{ name: act.name, price: act.price }],
      timezone: TZ,
    });
    const text = JSON.stringify(after.body);
    for (const secret of [
      PRIVATE_NOTE,
      "bruxism",
      practice.id,
      historyId,
      act._id.toString(),
      account.userId,
      account.email,
      PATIENT.phoneNumber,
      "notes",
      "practiceId",
      "medicalHistoryId",
      "patientSnapshot",
      "linkedUserId",
      "teeth",
    ])
      expect(text).not.toContain(secret);
  });

  it("never offers to cancel a practice-entered appointment, and the cancel route answers 404 for it", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const history = await createMedicalHistory(practice.id);
    const { appointment } = await createAppointment(history._id.toString(), {
      practiceId: practice.id,
      startsAt: at("10:00", 5),
      status: APPOINTMENT_STATUS.BOOKED,
    });
    await link(practice, booking, history._id.toString());

    const item = (await mine(account)).body.items.find(
      (entry: { id: string }) => entry.id === appointment._id.toString()
    );
    const cancel = await request(app)
      .post(`${BASE}/bookings/${appointment._id}/cancel`)
      .set("Authorization", account.auth);

    expect(item).toMatchObject({ status: APPOINTMENT_STATUS.BOOKED, canCancel: false, cancelUntil: null, linkedRecord: true });
    expect(cancel.status).toBe(404);
    expect((await stored(appointment._id.toString()))!.status).toBe(APPOINTMENT_STATUS.BOOKED);
  });

  it("shows only that record's practice-entered appointments, in its own practice", async () => {
    const account = newAccount();
    const stranger = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId, visitId } = await recordWithPastVisit(practice);
    const otherRecord = await recordWithPastVisit(practice);
    await link(practice, booking, historyId);
    // Another account's online booking that sits in the same record.
    const strangers = await book(stranger, practice, at("09:00"));
    await Appointments.updateOne({ _id: strangers }, { $set: { medicalHistoryId: historyId } });
    // An appointment of another practice that names this record's id.
    const otherPractice = new Types.ObjectId().toString();
    const { appointment: forged } = await createAppointment(historyId, { practiceId: otherPractice });

    const listed = ids(await mine(account));

    expect(listed.sort()).toEqual([booking, visitId].sort());
    expect(listed).not.toContain(otherRecord.visitId);
    expect(listed).not.toContain(strangers);
    expect(listed).not.toContain(forged._id.toString());
    expect(ids(await mine(stranger))).toEqual([strangers]);
  });

  it("gives the linked account no access through any other route", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId, visitId } = await recordWithPastVisit(practice);
    await link(practice, booking, historyId);

    const responses = await Promise.all([
      request(app).get(`${BASE}/appointments/${visitId}`).set("Authorization", account.auth),
      request(app).get(`${BASE}/medical-histories/${historyId}`).set("Authorization", account.auth),
      request(app).patch(`${BASE}/appointments/${visitId}`).set("Authorization", account.auth).send({ notes: "x" }),
      request(app).get(`${BASE}/appointments/online`).set("Authorization", account.auth),
    ]);

    expect(responses.map((response) => response.status)).toEqual([403, 403, 403, 403]);
  });
});

describe("POST /bookings/:id/unlink", () => {
  const ids = (response: { body: { items: { id: string }[] } }) => response.body.items.map((item) => item.id);

  it("removes the link through a practice-entered appointment: those disappear, the own bookings stay, and a repeat is the same", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId, visitId } = await recordWithPastVisit(practice);
    await link(practice, booking, historyId);
    expect(ids(await mine(account))).toEqual([booking, visitId]);

    const first = await unlinkByPatient(account, visitId);
    const second = await unlinkByPatient(account, visitId);

    expect([first.status, second.status]).toEqual([200, 200]);
    expect(first.body).toEqual({ linked: false });
    expect(second.body).toEqual({ linked: false });
    expect(ids(await mine(account))).toEqual([booking]);
    expect((await storedHistory(historyId))!.linkedUserId).toBeUndefined();
    expect((await stored(booking))!.medicalHistoryId).toBe(historyId);
    // The practice sees the record unlinked; the booking stays in it.
    expect((await online(practice)).body.items[0]).toMatchObject({ linked: false, medicalHistoryId: historyId });
    expect((await historyPage(practice, historyId)).body.link).toBeNull();
  });

  it("removes the link through the account's own booking, idempotently", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);
    await link(practice, booking, historyId);

    const first = await unlinkByPatient(account, booking);
    const second = await unlinkByPatient(account, booking);

    expect([first.status, second.status]).toEqual([200, 200]);
    expect((await storedHistory(historyId))!.linkedUserId).toBeUndefined();
  });

  it("answers 404 for an appointment the account cannot see, and changes nothing", async () => {
    const owner = newAccount();
    const stranger = newAccount();
    const booking = await book(owner, practice, at("08:00"));
    const { historyId, visitId } = await recordWithPastVisit(practice);
    await link(practice, booking, historyId);

    const othersBooking = await unlinkByPatient(stranger, booking);
    const othersRecord = await unlinkByPatient(stranger, visitId);
    const unknown = await unlinkByPatient(stranger, new Types.ObjectId().toString());
    const malformed = await unlinkByPatient(stranger, "nope");

    expect([othersBooking.status, othersRecord.status, unknown.status, malformed.status]).toEqual([404, 404, 404, 422]);
    expect(withoutTimestamp(othersBooking.body)).toEqual(withoutTimestamp(unknown.body));
    expect((await storedHistory(historyId))!.linkedUserId).toBe(owner.userId);
  });

  it("answers a practice-entered appointment of a record that was never linked to the account with 404", async () => {
    const account = newAccount();
    const { visitId } = await recordWithPastVisit(practice);

    expect((await unlinkByPatient(account, visitId)).status).toBe(404);
  });

  it("answers 401 without a token and 403 to a service token", async () => {
    const booking = await book(newAccount(), practice, at("08:00"));
    const service = bearer(createServiceToken("patients", [], { practiceId: practice.id }));

    const anonymous = await request(app).post(`${BASE}/bookings/${booking}/unlink`);
    const byService = await request(app).post(`${BASE}/bookings/${booking}/unlink`).set("Authorization", service);

    expect([anonymous.status, byService.status]).toEqual([401, 403]);
  });

  it("lets the practice link the account again afterwards", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId, visitId } = await recordWithPastVisit(practice);
    await link(practice, booking, historyId);
    await unlinkByPatient(account, visitId);

    const again = await link(practice, booking, historyId);

    expect(again.status).toBe(200);
    expect(ids(await mine(account))).toEqual([booking, visitId]);
  });
});

describe("round 2: own account, who linked, and races", () => {
  it("refuses to link the caller's own account, and writes nothing", async () => {
    const own = {
      userId: practice.doctor,
      email: practice.doctorEmail,
      auth: practice.header,
    };
    const booking = await book(own, practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);

    const response = await link(practice, booking, historyId);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(LINK_MESSAGES.OWN_ACCOUNT);
    expect(await storedHistory(historyId)).not.toHaveProperty("linkedUserId");
    expect((await stored(booking))!.medicalHistoryId).toBeUndefined();
  });

  it("stores the account's email and the linking member's email, shows them only to the practice, and clears them on unlink", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId, visitId } = await recordWithPastVisit(practice);
    await link(practice, booking, historyId);

    expect(await storedHistory(historyId)).toMatchObject({
      linkedAccountEmail: account.email,
      linkedByEmail: practice.doctorEmail,
    });
    const page = await historyPage(practice, historyId);
    expect(page.body.link).toEqual({
      linkedAt: expect.any(String),
      accountEmail: account.email,
      linkedByEmail: practice.doctorEmail,
    });
    const listed = await mine(account);
    expect(listed.body.items.map((item: { id: string }) => item.id)).toContain(visitId);
    for (const item of listed.body.items) expect(Object.keys(item).sort()).toEqual([...PATIENT_APPOINTMENT_KEYS]);
    const text = JSON.stringify(listed.body);
    for (const secret of [practice.doctorEmail, account.email, "accountEmail", "linkedByEmail", "linkedAt"])
      expect(text).not.toContain(secret);
    const unlinked = await unlinkByPatient(account, booking);
    expect(JSON.stringify(unlinked.body)).toBe(JSON.stringify({ linked: false }));

    const history = await storedHistory(historyId);
    expect(history).not.toHaveProperty("linkedAccountEmail");
    expect(history).not.toHaveProperty("linkedByEmail");
    expect((await historyPage(practice, historyId)).body.link).toBeNull();
  });

  it("a formerly linked account gets 404 once the record is linked to another account, and cannot touch that link", async () => {
    const first = newAccount();
    const second = newAccount();
    const { historyId, visitId } = await recordWithPastVisit(practice);
    await link(practice, await book(first, practice, at("08:00")), historyId);
    expect((await unlinkByPatient(first, visitId)).status).toBe(200);
    expect((await unlinkByPatient(first, visitId)).status).toBe(200);
    expect((await link(practice, await book(second, practice, at("09:00")), historyId)).status).toBe(200);

    const response = await unlinkByPatient(first, visitId);

    expect(response.status).toBe(404);
    const history = await storedHistory(historyId);
    expect(history).toMatchObject({ linkedUserId: second.userId });
    expect(history).not.toHaveProperty("unlinkedUserId");
  });

  describe("races, in the racing order", () => {
    it("attaching takes the bookings out again when the record is no longer linked to their account", async () => {
      const account = newAccount();
      const other = newAccount();
      const booking = await book(account, practice, at("08:00"));
      const { historyId } = await recordWithPastVisit(practice);
      // The record was meanwhile linked to someone else.
      await MedicalHistories.updateOne({ _id: historyId }, { $set: { linkedUserId: other.userId, linkedAt: new Date() } });

      const result = await attachToLinkedHistory(practice.id, account.userId, historyId, [new Types.ObjectId(booking)]);

      expect(result).toEqual({ attached: 0, stillLinked: false });
      expect((await stored(booking))!.medicalHistoryId).toBeUndefined();
    });

    it("a link removed between the link write and the attach answers 409 and leaves no booking in the record", async () => {
      const account = newAccount();
      const booking = await book(account, practice, at("08:00"));
      const { historyId } = await recordWithPastVisit(practice);
      const original = Appointments.updateMany.bind(Appointments);
      const spy = vi.spyOn(Appointments, "updateMany").mockImplementationOnce((filter, update) =>
        // The practice unlinks right before the attach.
        runningFirst(original(filter, update), () => unlinkByPractice(practice, historyId))
      );

      const response = await link(practice, booking, historyId);
      spy.mockRestore();

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(LINK_MESSAGES.LINK_REMOVED_MEANWHILE);
      expect((await stored(booking))!.medicalHistoryId).toBeUndefined();
      expect((await storedHistory(historyId))!.linkedUserId).toBeUndefined();
    });

    it("a repeated link of a record that was unlinked meanwhile is not answered as a success", async () => {
      const account = newAccount();
      const booking = await book(account, practice, at("08:00"));
      const { historyId } = await recordWithPastVisit(practice);
      expect((await link(practice, booking, historyId)).status).toBe(200);
      const original = MedicalHistories.exists.bind(MedicalHistories);
      const spy = vi.spyOn(MedicalHistories, "exists").mockImplementationOnce((filter) =>
        runningFirst(original(filter), () => unlinkByPractice(practice, historyId))
      );

      const response = await link(practice, booking, historyId);
      spy.mockRestore();

      expect(response.status).toBe(409);
    });

    it("a new booking is not filed in a record that was unlinked between the lookup and the write", async () => {
      const account = newAccount();
      const { historyId } = await recordWithPastVisit(practice);
      await link(practice, await book(account, practice, at("08:00")), historyId);
      const original = Appointments.updateMany.bind(Appointments);
      const spy = vi.spyOn(Appointments, "updateMany").mockImplementationOnce((filter, update) =>
        runningFirst(original(filter, update), () => unlinkByPractice(practice, historyId))
      );

      const later = await book(account, practice, at("09:00", 3));
      spy.mockRestore();

      expect((await stored(later))!.medicalHistoryId).toBeUndefined();
    });

    it("the practice's unlink answers linked: true when the record was linked again meanwhile", async () => {
      const first = newAccount();
      const second = newAccount();
      const { historyId } = await recordWithPastVisit(practice);
      await link(practice, await book(first, practice, at("08:00")), historyId);
      const original = MedicalHistories.updateOne.bind(MedicalHistories);
      const spy = vi.spyOn(MedicalHistories, "updateOne").mockImplementationOnce((filter, update) =>
        // Another request unlinked the first account and linked the second.
        runningFirst(original(filter, update), () =>
          original({ _id: historyId }, { $set: { linkedUserId: second.userId, linkedAt: new Date() } })
        )
      );

      const response = await unlinkByPractice(practice, historyId);
      spy.mockRestore();

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ linked: true });
      expect((await storedHistory(historyId))!.linkedUserId).toBe(second.userId);
    });
  });
});

describe("a confirmed email address (email step 2)", () => {
  it("asks the auth API about the booking's account with the medical-histories service token, then links", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);

    const response = await link(practice, booking, historyId);

    expect(response.status).toBe(200);
    // The practices API is asked too, in the background, for the practice's name (email step 5).
    const authCalls = httpStub.calls.filter((entry) => entry.url.includes("/api/v1/auth/"));
    expect(authCalls).toHaveLength(1);
    const [call] = authCalls;
    expect(call.url).toBe(`https://localhost:3000/api/v1/auth/users/${account.userId}/email-confirmation`);
    const token = String(call.options.headers?.Authorization).replace(/^Bearer /, "");
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    expect(payload.userId).toBe("service:medical-histories");
    expect(payload.role.accessResources).toEqual([
      { accessPrivilege: ACCESS_PRIVILEGE.READ_ALL, resource: RESOURCE.EMAIL_CONFIRMATIONS },
    ]);
    expect(payload.exp - payload.iat).toBe(60);
  });

  it("refuses an account whose address is not confirmed with the fixed message, and writes nothing", async () => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);
    httpStub.answer = { status: 200, body: { emailConfirmed: false } };

    const response = await link(practice, booking, historyId);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(LINKED_ACCOUNT_NOT_CONFIRMED_MESSAGE);
    expect(await storedHistory(historyId)).not.toHaveProperty("linkedUserId");
    expect((await stored(booking))!.medicalHistoryId).toBeUndefined();
  });

  it.each([
    ["the auth API cannot be reached", () => (httpStub.failWith = new Error("connect ECONNREFUSED"))],
    ["the auth API answers 503", () => (httpStub.answer = { status: 503, body: { message: "down" } })],
    ["the account is unknown to the auth API", () => (httpStub.answer = { status: 404, body: { message: "User Not Found!" } })],
    ["the answer has no boolean", () => (httpStub.answer = { status: 200, body: { emailConfirmed: "yes" } })],
  ])("fails closed when %s: 503, nothing written", async (_case, arrange) => {
    const account = newAccount();
    const booking = await book(account, practice, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);
    arrange();

    const response = await link(practice, booking, historyId);

    expect(response.status).toBe(503);
    expect(response.body.message).toBe(LINK_MESSAGES.CONFIRMATION_UNKNOWN);
    expect(await storedHistory(historyId)).not.toHaveProperty("linkedUserId");
    expect((await stored(booking))!.medicalHistoryId).toBeUndefined();
  });

  it("asks nothing when an earlier check already refuses (another practice's booking is a 404)", async () => {
    const account = newAccount();
    const elsewhere = await newPractice();
    const booking = await book(account, elsewhere, at("08:00"));
    const { historyId } = await recordWithPastVisit(practice);

    const response = await link(practice, booking, historyId);

    expect(response.status).toBe(404);
    expect(httpStub.calls).toHaveLength(0);
  });
});
