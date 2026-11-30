import { ACCESS_PRIVILEGE, RESOURCE } from "@nizar-repo/auth-types";
import { DEFAULT_BOOKING_SETTINGS } from "@nizar-repo/medical-histories-types";
import { createServiceToken, SERVICE_ONLY_MESSAGE } from "@nizar-repo/route-protection";
import { bearer } from "@nizar-repo/route-protection/testing";
import AvailabilityExceptions from "models/availabilityExceptions";
import AvailabilityRules from "models/availabilityRules";
import BookingSettings from "models/bookingSettings";
import { Types } from "mongoose";
import {
  app,
  as,
  asDoctor,
  BASE,
  fieldPaths,
  newDoctorId,
  PRACTICE_A,
  PRACTICE_B,
  request,
  useTestDatabase,
} from "test/helpers";
import { beforeEach, describe, expect, it } from "vitest";

import { formatLocalDate, localDateOf, parseLocalDate } from "helpers/slots";

useTestDatabase();

const SETTINGS_KEYS = [
  "cancellationDeadlineHours",
  "horizonDays",
  "minNoticeMinutes",
  "onlineBookingEnabled",
  "practiceSuspended",
  "slotMinutes",
  "timezone",
];

const settingsBody = (overrides: Record<string, unknown> = {}) => ({
  timezone: "Europe/Berlin",
  slotMinutes: 30,
  horizonDays: 30,
  minNoticeMinutes: 60,
  cancellationDeadlineHours: 12,
  onlineBookingEnabled: true,
  ...overrides,
});

const monday = (startTime: string, endTime: string) => ({ weekday: 1, startTime, endTime });

// Each test gets its own practice ids, so no stored settings leak between tests.
let practice: string;
let otherPractice: string;
let doctor: string;
beforeEach(() => {
  practice = new Types.ObjectId().toString();
  otherPractice = new Types.ObjectId().toString();
  doctor = newDoctorId();
});

const putSettings = (body: unknown, header = asDoctor(doctor, practice)) =>
  request(app).put(`${BASE}/booking-settings`).set("Authorization", header).send(body as object);
const getSettings = (header = asDoctor(doctor, practice)) =>
  request(app).get(`${BASE}/booking-settings`).set("Authorization", header);
const putRules = (rules: unknown, header = asDoctor(doctor, practice)) =>
  request(app).put(`${BASE}/availability/mine`).set("Authorization", header).send({ rules });
const getRules = (header = asDoctor(doctor, practice)) =>
  request(app).get(`${BASE}/availability/mine`).set("Authorization", header);
const postException = (body: unknown, header = asDoctor(doctor, practice)) =>
  request(app)
    .post(`${BASE}/availability/mine/exceptions`)
    .set("Authorization", header)
    .send(body as object);
const getExceptions = (header = asDoctor(doctor, practice)) =>
  request(app).get(`${BASE}/availability/mine/exceptions`).set("Authorization", header);
const deleteException = (id: string, header = asDoctor(doctor, practice)) =>
  request(app)
    .delete(`${BASE}/availability/mine/exceptions/${id}`)
    .set("Authorization", header);

describe("GET /booking-settings", () => {
  it("answers the defaults while the practice has saved nothing, and stores nothing", async () => {
    const response = await getSettings();

    expect(response.status).toBe(200);
    expect(response.body).toEqual(DEFAULT_BOOKING_SETTINGS);
    expect(response.body).toEqual({
      timezone: "Africa/Tunis",
      slotMinutes: 30,
      horizonDays: 60,
      minNoticeMinutes: 120,
      cancellationDeadlineHours: 24,
      onlineBookingEnabled: false,
      practiceSuspended: false,
    });
    expect(await BookingSettings.countDocuments({ practiceId: practice })).toBe(0);
  });

  it("answers exactly the settings keys, never ids or timestamps", async () => {
    await putSettings(settingsBody());

    const response = await getSettings();

    expect(Object.keys(response.body).sort()).toEqual(SETTINGS_KEYS);
  });

  it("answers 403 No practice to a doctor without a practice", async () => {
    const response = await getSettings(asDoctor(doctor, null));

    expect(response.status).toBe(403);
    expect(response.body.message).toBe("No practice");
  });
});

describe("PUT /booking-settings", () => {
  it("saves every field and answers the settings", async () => {
    const response = await putSettings(settingsBody());

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ...settingsBody(), practiceSuspended: false });
    expect((await getSettings()).body).toEqual(response.body);
  });

  it("is shared by the doctors of the practice and not seen by another practice", async () => {
    await putSettings(settingsBody());

    expect((await getSettings(asDoctor(newDoctorId(), practice))).body.timezone).toBe(
      "Europe/Berlin"
    );
    expect((await getSettings(asDoctor(newDoctorId(), otherPractice))).body).toEqual(
      DEFAULT_BOOKING_SETTINGS
    );
  });

  it("never changes another practice's settings", async () => {
    await putSettings(settingsBody({ horizonDays: 10 }));

    await putSettings(settingsBody({ horizonDays: 99 }), asDoctor(newDoctorId(), otherPractice));

    expect((await getSettings()).body.horizonDays).toBe(10);
  });

  it("writes only the whitelisted fields: not practiceSuspended, practiceId or ids", async () => {
    const response = await putSettings({
      ...settingsBody(),
      practiceSuspended: true,
      suspensionChangedAt: "2030-01-01T00:00:00.000Z",
      practiceId: otherPractice,
      _id: new Types.ObjectId().toString(),
      extra: "x",
    });

    expect(response.status).toBe(200);
    expect(response.body.practiceSuspended).toBe(false);
    const stored = await BookingSettings.findOne({ practiceId: practice }).lean();
    expect(stored).toMatchObject({ practiceSuspended: false });
    expect(stored).not.toHaveProperty("suspensionChangedAt");
    expect(stored).not.toHaveProperty("extra");
    expect(await BookingSettings.countDocuments({ practiceId: otherPractice })).toBe(0);
  });

  it.each<[string, Record<string, unknown>]>([
    ["timezone", { timezone: "Mars/Olympus" }],
    ["timezone", { timezone: 42 }],
    ["timezone", { timezone: undefined }],
    ["slotMinutes", { slotMinutes: 25 }],
    ["slotMinutes", { slotMinutes: "30" }],
    ["slotMinutes", { slotMinutes: undefined }],
    ["horizonDays", { horizonDays: 0 }],
    ["horizonDays", { horizonDays: 181 }],
    ["horizonDays", { horizonDays: 1.5 }],
    ["minNoticeMinutes", { minNoticeMinutes: -1 }],
    ["minNoticeMinutes", { minNoticeMinutes: 10081 }],
    ["cancellationDeadlineHours", { cancellationDeadlineHours: 169 }],
    ["cancellationDeadlineHours", { cancellationDeadlineHours: "24" }],
    ["onlineBookingEnabled", { onlineBookingEnabled: "true" }],
    ["onlineBookingEnabled", { onlineBookingEnabled: 1 }],
  ])("answers 422 naming %s for %j and writes nothing", async (field, overrides) => {
    const response = await putSettings(settingsBody(overrides));

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual([field]);
    expect(await BookingSettings.countDocuments({ practiceId: practice })).toBe(0);
  });

  it("accepts the limits of every number", async () => {
    for (const overrides of [
      { horizonDays: 1, minNoticeMinutes: 0, cancellationDeadlineHours: 0 },
      { horizonDays: 180, minNoticeMinutes: 10080, cancellationDeadlineHours: 168 },
    ])
      expect((await putSettings(settingsBody(overrides))).status).toBe(200);
    for (const slotMinutes of [15, 20, 30, 45, 60])
      expect((await putSettings(settingsBody({ slotMinutes }))).status).toBe(200);
  });

  it("keeps one document when five first saves race", async () => {
    const responses = await Promise.all(
      [1, 2, 3, 4, 5].map((horizonDays) => putSettings(settingsBody({ horizonDays })))
    );

    expect(responses.map((response) => response.status)).toEqual([200, 200, 200, 200, 200]);
    expect(await BookingSettings.countDocuments({ practiceId: practice })).toBe(1);
  });

  it("answers 403 No practice and writes nothing for a doctor without a practice", async () => {
    const response = await putSettings(settingsBody(), asDoctor(doctor, null));

    expect(response.status).toBe(403);
    expect(await BookingSettings.countDocuments({ practiceId: practice })).toBe(0);
  });
});

describe("the slot length cannot leave stored hours off its grid", () => {
  it("refuses a slot length that a doctor's hours do not fit, naming them, and changes nothing", async () => {
    await putSettings(settingsBody({ slotMinutes: 30 }));
    await putRules([monday("09:30", "12:00"), { weekday: 3, startTime: "14:00", endTime: "16:00" }]);

    const response = await putSettings(settingsBody({ slotMinutes: 60 }));

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["slotMinutes"]);
    expect(response.body.fields[0].msg).toBe(
      "Working hours of this practice do not fit 60-minute slots: Monday 09:30-12:00. Change those hours first."
    );
    expect((await getSettings()).body.slotMinutes).toBe(30);
  });

  it("also counts the hours of the practice's other doctors, not another practice's", async () => {
    await putRules([monday("09:00", "12:00")]);
    const colleague = newDoctorId();
    await putRules([monday("08:30", "09:00")], asDoctor(colleague, practice));
    await putRules([monday("10:30", "11:00")], asDoctor(newDoctorId(), otherPractice));

    const response = await putSettings(settingsBody({ slotMinutes: 60 }));

    expect(response.status).toBe(422);
    expect(response.body.fields[0].msg).toContain("Monday 08:30-09:00");
    expect(response.body.fields[0].msg).not.toContain("10:30");
  });

  it("names at most five ranges and counts the rest", async () => {
    await putRules(
      [1, 2, 3, 4, 5, 6, 0].map((weekday) => ({ weekday, startTime: "09:30", endTime: "10:00" }))
    );

    const response = await putSettings(settingsBody({ slotMinutes: 60 }));

    expect(response.body.fields[0].msg).toMatch(/ and 2 more\. Change those hours first\.$/);
  });

  it("accepts a slot length every stored range fits (a finer grid)", async () => {
    await putRules([monday("09:30", "12:00")]);

    const response = await putSettings(settingsBody({ slotMinutes: 15 }));

    expect(response.status).toBe(200);
    expect(response.body.slotMinutes).toBe(15);
  });

  it("then refuses hours off the new grid", async () => {
    await putSettings(settingsBody({ slotMinutes: 60 }));

    const response = await putRules([monday("09:30", "12:00")]);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["rules[0].startTime"]);
    expect(response.body.fields[0].msg).toBe(
      "Monday 09:30 is not on the 60-minute grid of this practice"
    );
  });
});

describe("GET and PUT /availability/mine", () => {
  it("answers an empty week before the first save", async () => {
    const response = await getRules();

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ rules: [] });
  });

  it("replaces the whole week, sorted by weekday and start, and answers it", async () => {
    const response = await putRules([
      { weekday: 3, startTime: "14:00", endTime: "18:00" },
      monday("14:00", "17:00"),
      monday("08:00", "12:00"),
    ]);

    const expected = {
      rules: [
        monday("08:00", "12:00"),
        monday("14:00", "17:00"),
        { weekday: 3, startTime: "14:00", endTime: "18:00" },
      ],
    };
    expect(response.status).toBe(200);
    expect(response.body).toEqual(expected);
    expect((await getRules()).body).toEqual(expected);

    await putRules([{ weekday: 5, startTime: "09:00", endTime: "10:00" }]);
    expect((await getRules()).body).toEqual({
      rules: [{ weekday: 5, startTime: "09:00", endTime: "10:00" }],
    });
    expect(await AvailabilityRules.countDocuments({ doctorId: doctor })).toBe(1);
  });

  it("clears the week with an empty list", async () => {
    await putRules([monday("08:00", "12:00")]);

    expect((await putRules([])).body).toEqual({ rules: [] });
    expect((await getRules()).body).toEqual({ rules: [] });
  });

  it("stores only weekday, start and end, with the practice and doctor from the token", async () => {
    await putRules([{ ...monday("08:00", "09:00"), doctorId: "x", practiceId: "y", _id: "z" }]);
    await request(app)
      .put(`${BASE}/availability/mine`)
      .set("Authorization", asDoctor(doctor, practice))
      .send({ rules: [monday("08:00", "09:00")], doctorId: newDoctorId(), practiceId: otherPractice });

    const stored = await AvailabilityRules.findOne({ doctorId: doctor }).lean();
    expect(stored).toMatchObject({ practiceId: practice, doctorId: doctor });
    expect(stored!.rules).toEqual([monday("08:00", "09:00")]);
    expect(await AvailabilityRules.countDocuments({ practiceId: otherPractice })).toBe(0);
  });

  it.each<[string, unknown, string[]]>([
    ["not a list", "Monday", ["rules"]],
    ["no list", undefined, ["rules"]],
    [
      "too many ranges",
      Array.from({ length: 71 }, (_, index) => ({
        weekday: index % 7,
        startTime: formatTime(Math.floor(index / 7)),
        endTime: formatTime(Math.floor(index / 7) + 0.5),
      })),
      ["rules"],
    ],
    ["a range that is not an object", ["09:00"], ["rules[0]", "rules[0].weekday", "rules[0].startTime", "rules[0].endTime"]],
    ["weekday 7", [{ weekday: 7, startTime: "09:00", endTime: "10:00" }], ["rules[0].weekday"]],
    ["weekday as text", [{ weekday: "1", startTime: "09:00", endTime: "10:00" }], ["rules[0].weekday"]],
    ["a time without two digits", [monday("9:00", "10:00")], ["rules[0].startTime"]],
    ["24:00", [monday("09:00", "24:00")], ["rules[0].endTime"]],
    ["an end before the start", [monday("10:00", "09:00")], ["rules[0].endTime"]],
    ["an empty range", [monday("10:00", "10:00")], ["rules[0].endTime"]],
    ["a range off the grid", [monday("09:10", "10:00")], ["rules[0].startTime"]],
    [
      "overlapping ranges",
      [monday("09:00", "11:00"), monday("10:00", "12:00")],
      ["rules[0].startTime", "rules[1].startTime"],
    ],
    [
      "touching ranges",
      [monday("09:00", "10:00"), monday("10:00", "12:00")],
      ["rules[0].startTime", "rules[1].startTime"],
    ],
    [
      "the same range twice",
      [monday("09:00", "10:00"), monday("09:00", "10:00")],
      ["rules[0].startTime", "rules[1].startTime"],
    ],
  ])("answers 422 for %s and keeps the stored week", async (_name, rules, paths) => {
    await putRules([monday("08:00", "09:00")]);

    const response = await putRules(rules);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body).sort()).toEqual([...paths].sort());
    expect((await getRules()).body).toEqual({ rules: [monday("08:00", "09:00")] });
  });

  it("accepts the same range on two weekdays and a range ending at 23:30", async () => {
    const response = await putRules([
      monday("09:00", "10:00"),
      { weekday: 2, startTime: "09:00", endTime: "10:00" },
      { weekday: 6, startTime: "00:00", endTime: "23:30" },
    ]);

    expect(response.status).toBe(200);
  });

  it("keeps doctors apart: a colleague of the same practice neither reads nor changes my week", async () => {
    await putRules([monday("08:00", "12:00")]);
    const colleague = asDoctor(newDoctorId(), practice);

    expect((await getRules(colleague)).body).toEqual({ rules: [] });
    await putRules([monday("14:00", "15:00")], colleague);

    expect((await getRules()).body).toEqual({ rules: [monday("08:00", "12:00")] });
  });

  it("keeps practices apart: a doctor of another practice sees nothing of mine", async () => {
    await putRules([monday("08:00", "12:00")]);

    expect((await getRules(asDoctor(newDoctorId(), otherPractice))).body).toEqual({ rules: [] });
    // The same account in a token of another practice does not see it either.
    expect((await getRules(asDoctor(doctor, otherPractice))).body).toEqual({ rules: [] });
  });

  it("answers 403 No practice and writes nothing without a practice", async () => {
    const response = await putRules([monday("08:00", "12:00")], asDoctor(doctor, null));

    expect(response.status).toBe(403);
    expect(await AvailabilityRules.countDocuments({ doctorId: doctor })).toBe(0);
  });

  it("keeps one document when two first saves race", async () => {
    const responses = await Promise.all([
      putRules([monday("08:00", "09:00")]),
      putRules([monday("10:00", "11:00")]),
    ]);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(await AvailabilityRules.countDocuments({ doctorId: doctor })).toBe(1);
  });
});

/** "HH:mm" for a number of hours (0.5 = 30 minutes), for long lists. */
function formatTime(hours: number) {
  const minutes = Math.round(hours * 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

describe("closed days: /availability/mine/exceptions", () => {
  // Dates relative to today in the practice's time zone (the default, Tunis).
  const today = parseLocalDate(localDateOf(new Date(), "Africa/Tunis"))!;
  const day = (offset: number) => formatLocalDate(today + offset);

  it("creates a closed period and answers it (201)", async () => {
    const response = await postException({
      fromDate: day(10),
      toDate: day(12),
      reason: "  Conference  ",
    });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      _id: expect.any(String),
      fromDate: day(10),
      toDate: day(12),
      reason: "Conference",
      practiceId: practice,
      doctorId: doctor,
    });
  });

  it("stores no reason for an empty one", async () => {
    const response = await postException({ fromDate: day(1), toDate: day(1), reason: "   " });

    expect(response.status).toBe(201);
    expect(response.body).not.toHaveProperty("reason");
  });

  it("lists upcoming periods first (earliest first), then past ones (latest first)", async () => {
    await postException({ fromDate: day(-30), toDate: day(-28) });
    await postException({ fromDate: day(20), toDate: day(20) });
    await postException({ fromDate: day(-5), toDate: day(-5) });
    await postException({ fromDate: day(-2), toDate: day(0) });
    await postException({ fromDate: day(3), toDate: day(4) });

    const response = await getExceptions();

    expect(response.status).toBe(200);
    expect(response.body.map((entry: { fromDate: string }) => entry.fromDate)).toEqual([
      day(-2),
      day(3),
      day(20),
      day(-5),
      day(-30),
    ]);
  });

  it("takes the practice and the doctor from the token, never from the body", async () => {
    const response = await postException({
      fromDate: day(1),
      toDate: day(2),
      doctorId: newDoctorId(),
      practiceId: otherPractice,
    });

    expect(response.body).toMatchObject({ practiceId: practice, doctorId: doctor });
  });

  it.each<[string, Record<string, unknown>, string[]]>([
    ["no dates", {}, ["fromDate", "toDate"]],
    ["a date that does not exist", { fromDate: "2027-02-30", toDate: "2027-03-01" }, ["fromDate"]],
    ["another format", { fromDate: "01/03/2027", toDate: "2027-03-01" }, ["fromDate"]],
    ["a date before 2000", { fromDate: "1999-12-31", toDate: "2000-01-01" }, ["fromDate"]],
    ["a last day before the first", { fromDate: "2027-03-02", toDate: "2027-03-01" }, ["toDate"]],
    ["367 days", { fromDate: "2027-01-01", toDate: "2028-01-02" }, ["toDate"]],
    ["a reason too long", { fromDate: "2027-01-01", toDate: "2027-01-01", reason: "x".repeat(201) }, ["reason"]],
    ["a reason that is not text", { fromDate: "2027-01-01", toDate: "2027-01-01", reason: 5 }, ["reason"]],
  ])("answers 422 for %s and stores nothing", async (_name, body, paths) => {
    const response = await postException(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(paths);
    expect(await AvailabilityExceptions.countDocuments({ doctorId: doctor })).toBe(0);
  });

  it("accepts 366 days and a reason of 200 characters", async () => {
    const response = await postException({
      fromDate: "2027-01-01",
      toDate: "2028-01-01",
      reason: "x".repeat(200),
    });

    expect(response.status).toBe(201);
  });

  it("deletes my own closed period, then answers 404", async () => {
    const { body } = await postException({ fromDate: day(1), toDate: day(1) });

    expect((await deleteException(body._id)).status).toBe(200);
    expect((await deleteException(body._id)).status).toBe(404);
    expect((await getExceptions()).body).toEqual([]);
  });

  it("answers 404 for a colleague's or another practice's closed period and deletes nothing", async () => {
    const { body } = await postException({ fromDate: day(1), toDate: day(1) });

    const colleague = await deleteException(body._id, asDoctor(newDoctorId(), practice));
    const foreign = await deleteException(body._id, asDoctor(newDoctorId(), otherPractice));
    const sameAccountOtherPractice = await deleteException(body._id, asDoctor(doctor, otherPractice));

    for (const response of [colleague, foreign, sameAccountOtherPractice]) {
      expect(response.status).toBe(404);
      expect(response.body.message).toBe("Closed period not found");
    }
    expect(await AvailabilityExceptions.countDocuments({ _id: body._id })).toBe(1);
  });

  it("answers 422 for a malformed id", async () => {
    const response = await deleteException("not-an-id");

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual(["id"]);
  });

  it("never lists a colleague's or another practice's closed periods", async () => {
    await postException({ fromDate: day(1), toDate: day(1) });

    expect((await getExceptions(asDoctor(newDoctorId(), practice))).body).toEqual([]);
    expect((await getExceptions(asDoctor(newDoctorId(), otherPractice))).body).toEqual([]);
  });

  it("answers 403 No practice without a practice", async () => {
    expect((await getExceptions(asDoctor(doctor, null))).status).toBe(403);
    expect((await postException({ fromDate: day(1), toDate: day(1) }, asDoctor(doctor, null))).status).toBe(403);
  });
});

describe("POST /booking-settings/suspension (the practices API only)", () => {
  const practicesToken = (
    practiceId: string | null = practice,
    resource: RESOURCE = RESOURCE.BOOKING_SUSPENSIONS,
    service = "practices"
  ) =>
    bearer(
      createServiceToken(
        service,
        [{ accessPrivilege: ACCESS_PRIVILEGE.WRITE_ALL, resource }],
        practiceId === null ? {} : { practiceId }
      )
    );
  const suspend = (body: unknown, header = practicesToken()) =>
    request(app)
      .post(`${BASE}/booking-settings/suspension`)
      .set("Authorization", header)
      .send(body as object);

  it("suspends a practice that saved nothing yet, creating its settings with the defaults", async () => {
    const response = await suspend({ suspended: true, changedAt: "2026-12-01T10:00:00.000Z" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ practiceSuspended: true });
    expect((await getSettings()).body).toEqual({
      ...DEFAULT_BOOKING_SETTINGS,
      practiceSuspended: true,
    });
  });

  it("keeps the practice's own settings and only switches the flag", async () => {
    await putSettings(settingsBody());

    await suspend({ suspended: true, changedAt: "2026-12-01T10:00:00.000Z" });
    expect((await getSettings()).body).toEqual({ ...settingsBody(), practiceSuspended: true });
    await suspend({ suspended: false, changedAt: "2026-12-01T11:00:00.000Z" });
    expect((await getSettings()).body).toEqual({ ...settingsBody(), practiceSuspended: false });
  });

  it("touches only the practice in the token", async () => {
    await suspend({ suspended: true, changedAt: "2026-12-01T10:00:00.000Z" });

    expect((await getSettings(asDoctor(newDoctorId(), otherPractice))).body.practiceSuspended).toBe(
      false
    );
  });

  it("ignores a change older than the stored one, and applies the same one again", async () => {
    await suspend({ suspended: true, changedAt: "2026-12-01T11:00:00.000Z" });

    const older = await suspend({ suspended: false, changedAt: "2026-12-01T10:00:00.000Z" });
    expect(older.status).toBe(200);
    expect(older.body).toEqual({ practiceSuspended: true });

    const same = await suspend({ suspended: true, changedAt: "2026-12-01T11:00:00.000Z" });
    expect(same.body).toEqual({ practiceSuspended: true });
    expect(await BookingSettings.countDocuments({ practiceId: practice })).toBe(1);
  });

  it("ends with the latest change when calls race in any order", async () => {
    await Promise.all([
      suspend({ suspended: false, changedAt: "2026-12-01T12:00:00.000Z" }),
      suspend({ suspended: true, changedAt: "2026-12-01T10:00:00.000Z" }),
      suspend({ suspended: true, changedAt: "2026-12-01T11:00:00.000Z" }),
    ]);

    expect((await getSettings()).body.practiceSuspended).toBe(false);
    expect(await BookingSettings.countDocuments({ practiceId: practice })).toBe(1);
  });

  it("cannot be undone by the practice's own PUT", async () => {
    await suspend({ suspended: true, changedAt: "2026-12-01T10:00:00.000Z" });

    await putSettings({ ...settingsBody(), practiceSuspended: false });

    expect((await getSettings()).body.practiceSuspended).toBe(true);
  });

  it.each<[string, () => string, number, string]>([
    ["GOD", () => as.GOD(practice), 403, SERVICE_ONLY_MESSAGE],
    ["DOCTOR", () => asDoctor(doctor, practice), 403, "Insufficient permissions for this resource"],
    ["USER", () => as.USER(practice), 403, "Insufficient permissions for this resource"],
    [
      "the patients service token, even with the privilege",
      () => practicesToken(practice, RESOURCE.BOOKING_SUSPENSIONS, "patients"),
      403,
      SERVICE_ONLY_MESSAGE,
    ],
    [
      "the practices token without the privilege",
      () => practicesToken(practice, RESOURCE.PRACTICE_MEMBERSHIPS),
      403,
      "Insufficient permissions for this resource",
    ],
    ["the practices token without a practice", () => practicesToken(null), 403, "No practice"],
  ])("refuses %s and changes nothing", async (_name, header, status, message) => {
    const response = await suspend(
      { suspended: true, changedAt: "2026-12-01T10:00:00.000Z" },
      header()
    );

    expect(response.status).toBe(status);
    expect(response.body.message).toBe(message);
    expect(await BookingSettings.countDocuments({ practiceId: practice })).toBe(0);
  });

  it("answers 401 without a token", async () => {
    const response = await request(app)
      .post(`${BASE}/booking-settings/suspension`)
      .send({ suspended: true, changedAt: "2026-12-01T10:00:00.000Z" });

    expect(response.status).toBe(401);
  });

  it.each<[string, Record<string, unknown>]>([
    ["suspended", { suspended: "yes", changedAt: "2026-12-01T10:00:00.000Z" }],
    ["changedAt", { suspended: true, changedAt: "yesterday" }],
    ["changedAt", { suspended: true }],
  ])("answers 422 naming %s", async (field, body) => {
    const response = await suspend(body);

    expect(response.status).toBe(422);
    expect(fieldPaths(response.body)).toEqual([field]);
    expect(await BookingSettings.countDocuments({ practiceId: practice })).toBe(0);
  });
});

describe("tokens of the shared test practices", () => {
  it("serve the default practices too (PRACTICE_A and PRACTICE_B differ)", async () => {
    expect(PRACTICE_A).not.toBe(PRACTICE_B);
    expect((await getSettings(as.DOCTOR())).status).toBe(200);
  });
});
