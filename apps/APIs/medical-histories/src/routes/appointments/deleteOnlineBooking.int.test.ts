/**
 * DELETE /appointments/:id and online bookings (email step 4, round 2): a
 * practice cannot delete an online booking that has not begun unless it is
 * CANCELLED (the patient would never be told, whatever status it was moved
 * to first); it cancels it first. Everything else can still be deleted.
 */
import { userRole } from "@nizar-repo/auth-types/enums/defaultRoles";
import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import { bearer, fakeObjectId, tokenForRole } from "@nizar-repo/route-protection/testing";
import Appointments from "models/appointments";
import { Types } from "mongoose";
import { deleteAppointmentData, LIVE_ONLINE_BOOKING_DELETE_MESSAGE } from "services/appointments";
import {
  app,
  asDoctor,
  BASE,
  createAct,
  createMedicalHistory,
  newAppointment,
  request,
  useTestDatabase,
} from "test/helpers";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { formatLocalDate, localDateOf, parseLocalDate } from "helpers/slots";

useTestDatabase();
vi.setConfig({ testTimeout: 20_000 });

const TZ = "Africa/Tunis";
const at = (time: string, offset = 2) =>
  `${formatLocalDate(parseLocalDate(localDateOf(new Date(), TZ))! + offset)}T${time}:00.000Z`;

let practice: string;
let doctor: string;
let act: string;
const header = () => asDoctor(doctor, practice);

beforeEach(async () => {
  practice = new Types.ObjectId().toString();
  doctor = fakeObjectId();
  await request(app).put(`${BASE}/booking-settings`).set("Authorization", header()).send({
    timezone: TZ,
    slotMinutes: 30,
    horizonDays: 60,
    minNoticeMinutes: 0,
    cancellationDeadlineHours: 24,
    onlineBookingEnabled: true,
  });
  await request(app)
    .put(`${BASE}/availability/mine`)
    .set("Authorization", header())
    .send({ rules: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, startTime: "09:00", endTime: "12:00" })) });
  act = (await createAct({ practiceId: practice, bookableOnline: true, durationMinutes: 30 }))._id.toString();
});

const book = async (startsAt = at("08:00")) => {
  const userId = fakeObjectId();
  const auth = bearer(tokenForRole(userRole, { userId, email: `p-${userId}@example.test`, emailConfirmed: true }));
  const response = await request(app)
    .post(`${BASE}/bookings`)
    .set("Authorization", auth)
    .send({
      doctorId: doctor,
      actId: act,
      startsAt,
      patient: { fullName: "Amira", birthDate: "1990-04-17", phoneNumber: "+216 71 123 456" },
    });
  expect(response.status).toBe(201);
  return response.body.id as string;
};
const remove = (id: string) => request(app).delete(`${BASE}/appointments/${id}`).set("Authorization", header());
const change = (id: string, body: Record<string, unknown>) =>
  request(app).patch(`${BASE}/appointments/${id}`).set("Authorization", header()).send(body);

describe("DELETE /appointments/:id of an online booking", () => {
  it("refuses a booked one that has not begun, with the fixed message, and keeps it", async () => {
    const id = await book();

    const response = await remove(id);

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(LIVE_ONLINE_BOOKING_DELETE_MESSAGE);
    expect(response.body.message).toMatch(/Cancel it first, so the patient is told/);
    expect(await Appointments.exists({ _id: id })).toBeTruthy();
  });

  it("deletes it once cancelled", async () => {
    const id = await book();
    expect((await change(id, { status: APPOINTMENT_STATUS.CANCELLED })).status).toBe(200);

    expect((await remove(id)).status).toBe(200);
    expect(await Appointments.exists({ _id: id })).toBeNull();
  });

  it.each([APPOINTMENT_STATUS.COMPLETED, APPOINTMENT_STATUS.NO_SHOW])(
    "refuses one marked %s while it has not begun (two calls no longer get round the rule), and keeps it",
    async (status) => {
      const id = await book();
      expect((await change(id, { status })).status).toBe(200);

      const response = await remove(id);

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(LIVE_ONLINE_BOOKING_DELETE_MESSAGE);
      expect(await Appointments.exists({ _id: id })).toBeTruthy();
    }
  );

  it.each([APPOINTMENT_STATUS.COMPLETED, APPOINTMENT_STATUS.NO_SHOW])(
    "deletes one marked %s once its start has passed",
    async (status) => {
      const id = await book();
      expect((await change(id, { status })).status).toBe(200);
      const later = new Date(new Date(at("08:00")).getTime() + 60_000);

      await expect(deleteAppointmentData(practice, id, later)).resolves.toBeUndefined();
      expect(await Appointments.exists({ _id: id })).toBeNull();
    }
  );

  it("deletes a booked one that has already begun", async () => {
    const id = await book();
    const later = new Date(new Date(at("08:00")).getTime() + 60_000);
    await expect(deleteAppointmentData(practice, id, later)).resolves.toBeUndefined();
    expect(await Appointments.exists({ _id: id })).toBeNull();
  });

  it("still answers 404 for another practice's live booking, never 409", async () => {
    const id = await book();
    const response = await request(app)
      .delete(`${BASE}/appointments/${id}`)
      .set("Authorization", asDoctor(fakeObjectId(), new Types.ObjectId().toString()));
    expect(response.status).toBe(404);
    expect(await Appointments.exists({ _id: id })).toBeTruthy();
  });
});

describe("DELETE /appointments/:id of a practice-made appointment", () => {
  it("still deletes a booked one in the future", async () => {
    const history = await createMedicalHistory(practice);
    const made = await request(app)
      .post(`${BASE}/appointments/${history._id}`)
      .set("Authorization", header())
      .send(newAppointment([act], { startsAt: at("09:00", 5) }));
    expect(made.status).toBe(201);
    const stored = await Appointments.findOne({ medicalHistoryId: history._id.toString() }).lean();

    expect((await remove(stored!._id.toString())).status).toBe(200);
  });
});
