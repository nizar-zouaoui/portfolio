/**
 * GET /appointments/calendar: who may call it, the bounds of the range, which
 * appointments overlap it, and the fields answered (an allow-list). Practice
 * isolation is in routes/isolation.int.test.ts.
 */
import {
  CALENDAR_APPOINTMENT_KEYS,
  CALENDAR_LIMITS,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import Appointments from "models/appointments";
import { calendarFilter } from "services/calendar";
import {
  app,
  as,
  BASE,
  createAct,
  createAppointment,
  createMedicalHistory,
  fieldPaths,
  newDoctorId,
  PRACTICE_A,
  PRACTICE_B,
  request,
  useTestDatabase,
} from "test/helpers";
import {
  CALENDAR_FROM_MESSAGE,
  CALENDAR_ORDER_MESSAGE,
  CALENDAR_RANGE_MESSAGE,
  CALENDAR_TO_MESSAGE,
} from "validators/calendar";
import { describe, expect, it } from "vitest";

useTestDatabase();

const CALENDAR = `${BASE}/appointments/calendar`;
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** How many documents the query examined, read from its "executionStats" explain (typed as a document list by Mongoose). */
const docsExamined = (plan: unknown): number => {
  const stats = typeof plan === "object" && plan !== null && "executionStats" in plan ? plan.executionStats : undefined;
  if (
    typeof stats !== "object" ||
    stats === null ||
    !("totalDocsExamined" in stats) ||
    typeof stats.totalDocsExamined !== "number"
  )
    throw new Error("the explain has no executionStats.totalDocsExamined");
  return stats.totalDocsExamined;
};
/** Every test reads its own month of year 2998, so they never see each other's data. */
const month = (index: number) => `2998-${String(index).padStart(2, "0")}`;

/** An online booking saved directly (its own doctor, so the slot index never collides). */
const createOnlineBooking = async (startsAt: string, overrides: Record<string, unknown> = {}) => {
  const act = await createAct({ name: `Check-up ${startsAt}` });
  const start = new Date(startsAt);
  return Appointments.create({
    practiceId: PRACTICE_A,
    doctorId: newDoctorId(),
    source: APPOINTMENT_SOURCE.ONLINE,
    status: APPOINTMENT_STATUS.BOOKED,
    startsAt: start,
    endsAt: new Date(start.getTime() + 30 * MINUTE),
    acts: [{ id: act._id.toString(), name: act.name, price: act.price }],
    reasonActId: act._id.toString(),
    confirmedPrice: act.price,
    paymentStatus: PAYMENT_STATUS.PENDING,
    patientUserId: newDoctorId(),
    patientSnapshot: {
      fullName: "Leila Mansouri",
      birthDate: "1990-04-17",
      phoneNumber: "+216 98 765 432",
      email: "leila@example.com",
    },
    patientNote: "First visit",
    ...overrides,
  });
};

const get = (query: Record<string, unknown>, header = as.DOCTOR()) =>
  request(app).get(CALENDAR).query(query).set("Authorization", header);

describe("GET /appointments/calendar: access", () => {
  const query = { from: `${month(1)}-01T00:00:00.000Z`, to: `${month(1)}-08T00:00:00.000Z` };

  it("answers 401 without a token", async () => {
    const response = await request(app).get(CALENDAR).query(query);
    expect(response.status).toBe(401);
  });

  it("answers 403 to an account without READ on APPOINTMENTS (a patient)", async () => {
    const response = await get(query, as.USER());
    expect(response.status).toBe(403);
  });

  it.each(["DOCTOR", "GOD"] as const)("answers 200 to a %s of a practice", async (role) => {
    const response = await get(query, as[role]());
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      from: query.from,
      to: query.to,
      items: [],
      truncated: false,
    });
  });
});

describe("GET /appointments/calendar: the range", () => {
  it.each([
    ["no from", { to: "2998-01-08T00:00:00.000Z" }, ["from"]],
    ["no to", { from: "2998-01-01T00:00:00.000Z" }, ["to"]],
    ["a date without a time", { from: "2998-01-01", to: "2998-01-08T00:00:00.000Z" }, ["from"]],
    ["a time without a zone", { from: "2998-01-01T00:00:00", to: "2998-01-08T00:00:00.000Z" }, ["from"]],
    ["a date that does not exist", { from: "2998-02-30T00:00:00.000Z", to: "2998-03-08T00:00:00.000Z" }, ["from"]],
    ["a repeated parameter", { from: ["2998-01-01T00:00:00.000Z", "2998-01-02T00:00:00.000Z"], to: "2998-01-08T00:00:00.000Z" }, ["from"]],
  ])("refuses %s with 422", async (_case, query, paths) => {
    const response = await get(query);
    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(paths);
  });

  it("names each problem", async () => {
    const response = await get({ from: "x", to: "y" });
    expect(response.status).toBe(422);
    expect(response.body.fields.map((field: { msg: string }) => field.msg)).toEqual([
      CALENDAR_FROM_MESSAGE,
      CALENDAR_TO_MESSAGE,
    ]);
  });

  it.each([
    ["equal to from", "2998-01-01T00:00:00.000Z"],
    ["before from", "2997-12-31T23:59:00.000Z"],
  ])("refuses a to %s", async (_case, to) => {
    const response = await get({ from: "2998-01-01T00:00:00.000Z", to });
    expect(response.status).toBe(422);
    expect(response.body.fields).toEqual([expect.objectContaining({ path: "to", msg: CALENDAR_ORDER_MESSAGE })]);
  });

  it(`accepts ${CALENDAR_LIMITS.RANGE_DAYS_MAX} days and refuses a minute more`, async () => {
    const from = new Date("2998-01-01T00:00:00.000Z");
    const longest = new Date(from.getTime() + CALENDAR_LIMITS.RANGE_DAYS_MAX * DAY);
    const ok = await get({ from: from.toISOString(), to: longest.toISOString() });
    const tooLong = await get({
      from: from.toISOString(),
      to: new Date(longest.getTime() + MINUTE).toISOString(),
    });

    expect(ok.status).toBe(200);
    expect(tooLong.status).toBe(422);
    expect(tooLong.body.fields).toEqual([expect.objectContaining({ path: "to", msg: CALENDAR_RANGE_MESSAGE })]);
  });

  it("accepts a zone offset and answers the instants in UTC", async () => {
    const response = await get({ from: "2998-01-01T00:00:00+01:00", to: "2998-01-02T00:00:00+01:00" });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      from: "2997-12-31T23:00:00.000Z",
      to: "2998-01-01T23:00:00.000Z",
    });
  });
});

describe("GET /appointments/calendar: the appointments", () => {
  it("answers every appointment that overlaps [from, to), by start, whatever its source or status", async () => {
    const m = month(3);
    const history = await createMedicalHistory();
    const historyId = history._id.toString();
    const at = (time: string, day = "10") => `${m}-${day}T${time}:00.000Z`;
    const made = async (startsAt: string, status = APPOINTMENT_STATUS.BOOKED) =>
      (await createAppointment(historyId, { startsAt, status })).appointment._id.toString();

    const endsAtFrom = await made(at("23:30", "09")); // ends exactly at `from`: out
    const crossesFrom = await made(at("23:45", "09")); // 23:45 to 00:15: in
    const completed = await made(at("09:00"), APPOINTMENT_STATUS.COMPLETED);
    const cancelled = await made(at("09:15"), APPOINTMENT_STATUS.CANCELLED);
    const noShow = await made(at("10:00"), APPOINTMENT_STATUS.NO_SHOW);
    const online = (await createOnlineBooking(at("08:30"))).toObject()._id.toString();
    const startsAtTo = await made(at("00:00", "11")); // starts exactly at `to`: out

    const response = await get({ from: at("00:00"), to: at("00:00", "11") });

    expect(response.status).toBe(200);
    const ids = response.body.items.map((item: { _id: string }) => item._id);
    expect(ids).toEqual([crossesFrom, online, completed, cancelled, noShow]);
    expect(ids).not.toContain(endsAtFrom);
    expect(ids).not.toContain(startsAtTo);
    expect(response.body.items.map((item: { status: string }) => item.status)).toEqual([
      "BOOKED",
      "BOOKED",
      "COMPLETED",
      "CANCELLED",
      "NO_SHOW",
    ]);
  });

  it("answers exactly the allow-listed fields of an appointment the practice entered", async () => {
    const m = month(4);
    const history = await createMedicalHistory();
    const { appointment, act } = await createAppointment(history._id.toString(), {
      startsAt: `${m}-10T09:00:00.000Z`,
      notes: "Private clinical note",
      confirmedPrice: 321,
    });
    await Appointments.updateOne(
      { _id: appointment._id },
      { $set: { doctorId: "doctor-1", "acts.0.name": act.name, "acts.0.price": 77 } }
    );

    const response = await get({ from: `${m}-10T00:00:00.000Z`, to: `${m}-11T00:00:00.000Z` });

    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([
      {
        _id: appointment._id.toString(),
        startsAt: `${m}-10T09:00:00.000Z`,
        endsAt: `${m}-10T09:30:00.000Z`,
        status: "BOOKED",
        source: "PRACTICE",
        doctorId: "doctor-1",
        medicalHistoryId: history._id.toString(),
        acts: [{ id: act._id.toString(), name: act.name }],
        patientName: null,
        patientNote: null,
      },
    ]);
    expect(Object.keys(response.body.items[0]).sort()).toEqual([...CALENDAR_APPOINTMENT_KEYS]);
    expect(response.text).not.toContain("Private clinical note");
    expect(response.text).not.toMatch(/"(teeth|price|notes|confirmedPrice|paymentStatus|practiceId)"/);
  });

  it("answers an online booking's patient name and note, never its birth date, phone, email or account", async () => {
    const m = month(5);
    const booking = await createOnlineBooking(`${m}-10T08:00:00.000Z`);

    const response = await get({ from: `${m}-10T00:00:00.000Z`, to: `${m}-11T00:00:00.000Z` });

    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([
      expect.objectContaining({
        _id: booking._id.toString(),
        source: "ONLINE",
        patientName: "Leila Mansouri",
        patientNote: "First visit",
        medicalHistoryId: null,
        acts: [{ id: booking.acts[0].id, name: booking.acts[0].name }],
      }),
    ]);
    expect(Object.keys(response.body.items[0]).sort()).toEqual([...CALENDAR_APPOINTMENT_KEYS]);
    for (const secret of ["1990-04-17", "+216 98 765 432", "leila@example.com", booking.patientUserId!])
      expect(response.text).not.toContain(secret);
    expect(response.text).not.toMatch(/"(slots|mail|patientSnapshot|patientUserId|reasonActId)"/);
  });

  it("fills a legacy act entry's name from the act of the same practice", async () => {
    const m = month(6);
    const history = await createMedicalHistory();
    const { appointment, act } = await createAppointment(history._id.toString(), {
      startsAt: `${m}-10T09:00:00.000Z`,
    });
    await Appointments.updateOne(
      { _id: appointment._id },
      { $unset: { "acts.0.name": "", "acts.0.price": "" } }
    );

    const response = await get({ from: `${m}-10T00:00:00.000Z`, to: `${m}-11T00:00:00.000Z` });

    expect(response.body.items[0].acts).toEqual([{ id: act._id.toString(), name: act.name }]);
  });
});

/** Appointments of the practice written directly, in one bulk write (no validation, no act lookups). */
const bulkAppointments = (
  count: number,
  startOf: (index: number) => number,
  minutes = 30,
  practiceId: string = PRACTICE_A
) =>
  Appointments.collection.insertMany(
    Array.from({ length: count }, (_, index) => ({
      practiceId,
      medicalHistoryId: "history-bulk",
      source: APPOINTMENT_SOURCE.PRACTICE,
      status: APPOINTMENT_STATUS.BOOKED,
      startsAt: new Date(startOf(index)),
      endsAt: new Date(startOf(index) + minutes * MINUTE),
      acts: [],
    }))
  );

describe("GET /appointments/calendar: range bound and limits", () => {
  it("returns an appointment that starts before `from` and ends inside the range, even a very long one, and not one that ended before `from`", async () => {
    const m = month(7);
    const history = await createMedicalHistory();
    const historyId = history._id.toString();
    const make = async (startsAt: string, endsAt: string) => {
      const { appointment } = await createAppointment(historyId, { startsAt });
      await Appointments.updateOne({ _id: appointment._id }, { $set: { endsAt: new Date(endsAt) } });
      return appointment._id.toString();
    };
    // A practice-made appointment has no maximum length: this one starts 30 days before `from`.
    const veryLong = await make(`${m}-01T08:00:00.000Z`, `${m}-20T08:00:00.000Z`);
    const crossing = await make(`${m}-19T23:00:00.000Z`, `${m}-20T01:00:00.000Z`);
    const endedBefore = await make(`${m}-19T20:00:00.000Z`, `${m}-19T23:59:59.000Z`);
    const inside = await make(`${m}-20T10:00:00.000Z`, `${m}-20T10:30:00.000Z`);

    const response = await get({ from: `${m}-20T00:00:00.000Z`, to: `${m}-21T00:00:00.000Z` });

    const ids = response.body.items.map((item: { _id: string }) => item._id);
    expect(ids).toEqual([veryLong, crossing, inside]);
    expect(ids).not.toContain(endedBefore);
  });

  it("with many older appointments, returns only the range and examines almost none of the older ones", async () => {
    const m = month(8);
    const base = new Date(`${m}-01T00:00:00.000Z`).getTime();
    await bulkAppointments(400, (index) => base + index * 60 * MINUTE); // about 17 days of history
    const from = new Date(`${m}-25T00:00:00.000Z`);
    const to = new Date(`${m}-26T00:00:00.000Z`);
    await bulkAppointments(3, (index) => from.getTime() + (index + 1) * 60 * MINUTE);

    const response = await get({ from: from.toISOString(), to: to.toISOString() });
    const plan = await Appointments.find(calendarFilter(PRACTICE_A, from, to))
      .sort({ startsAt: 1, _id: 1 })
      .limit(CALENDAR_LIMITS.ITEMS_MAX + 1)
      .explain("executionStats");

    expect(response.body.items).toHaveLength(3);
    expect(response.body.truncated).toBe(false);
    expect(docsExamined(plan)).toBeLessThan(20);
  });

  it("answers another practice's online booking to nobody: it is not in this practice's calendar", async () => {
    const m = month(9);
    const own = await createOnlineBooking(`${m}-10T08:00:00.000Z`);
    const foreign = await createOnlineBooking(`${m}-10T08:00:00.001Z`, { practiceId: PRACTICE_B });

    const response = await get({ from: `${m}-10T00:00:00.000Z`, to: `${m}-11T00:00:00.000Z` });
    const other = await get({ from: `${m}-10T00:00:00.000Z`, to: `${m}-11T00:00:00.000Z` }, as.DOCTOR(PRACTICE_B));

    expect(response.body.items.map((item: { _id: string }) => item._id)).toEqual([own._id.toString()]);
    expect(other.body.items.map((item: { _id: string }) => item._id)).toEqual([foreign._id.toString()]);
  });

  it(`stops at ${CALENDAR_LIMITS.ITEMS_MAX} items and says so with truncated: true`, async () => {
    const m = month(10);
    const base = new Date(`${m}-01T00:00:00.000Z`).getTime();
    await bulkAppointments(CALENDAR_LIMITS.ITEMS_MAX + 1, (index) => base + index * MINUTE, 1);

    const over = await get({ from: `${m}-01T00:00:00.000Z`, to: `${m}-10T00:00:00.000Z` });
    // Exactly the cap is not truncated: ask for the first ITEMS_MAX minutes only.
    const exact = await get({
      from: `${m}-01T00:00:00.000Z`,
      to: new Date(base + CALENDAR_LIMITS.ITEMS_MAX * MINUTE).toISOString(),
    });

    expect(over.status).toBe(200);
    expect(over.body.items).toHaveLength(CALENDAR_LIMITS.ITEMS_MAX);
    expect(over.body.truncated).toBe(true);
    expect(over.body.items[0].startsAt).toBe(`${m}-01T00:00:00.000Z`);
    expect(exact.body.items).toHaveLength(CALENDAR_LIMITS.ITEMS_MAX);
    expect(exact.body.truncated).toBe(false);
  });

  it("orders two appointments with the same start by _id", async () => {
    const m = month(11);
    const start = new Date(`${m}-10T09:00:00.000Z`).getTime();
    const inserted = await bulkAppointments(5, () => start);
    const expected = Object.values(inserted.insertedIds)
      .map(String)
      .sort();

    const response = await get({ from: `${m}-10T00:00:00.000Z`, to: `${m}-11T00:00:00.000Z` });

    expect(response.body.items.map((item: { _id: string }) => item._id)).toEqual(expected);
  });
});
