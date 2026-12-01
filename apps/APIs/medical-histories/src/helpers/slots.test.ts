import { APPOINTMENT_STATUS } from "@nizar-repo/medical-histories-types/enums";
import { describe, expect, it } from "vitest";

import {
  blocksDoctor,
  computeFreeSlots,
  isSupportedTimeZone,
  localDateOf,
  occupiedSlotStarts,
  parseClockTime,
  parseLocalDate,
  SlotInput,
  SlotInputError,
} from "./slots";

const DOCTOR = "doctor-a";
const OTHER_DOCTOR = "doctor-b";
// 2026-12-07 is a Monday (weekday 1); Tunis is UTC+1 all year.
const MONDAY = "2026-12-07";

const input = (overrides: Partial<SlotInput> = {}): SlotInput => ({
  timezone: "Africa/Tunis",
  minNoticeMinutes: 0,
  horizonDays: 180,
  rules: [{ weekday: 1, startTime: "09:00", endTime: "11:00" }],
  exceptions: [],
  appointments: [],
  doctorId: DOCTOR,
  durationMinutes: 30,
  fromDate: MONDAY,
  days: 1,
  now: new Date("2026-12-01T00:00:00.000Z"),
  ...overrides,
});

const at = (...times: string[]) => times.map((time) => `${time}:00.000Z`);
const booked = (
  startsAt: string,
  endsAt: string,
  extra: { status?: string; doctorId?: string | null } = {}
) => ({
  startsAt: new Date(startsAt),
  endsAt: new Date(endsAt),
  status: extra.status ?? APPOINTMENT_STATUS.BOOKED,
  ...("doctorId" in extra ? { doctorId: extra.doctorId } : { doctorId: DOCTOR }),
});

describe("computeFreeSlots: start times stepped by the act inside working ranges", () => {
  it("offers the range's start, then every act's length after it, while the act fits (Tunis, UTC+1)", () => {
    expect(computeFreeSlots(input())).toEqual(
      at("2026-12-07T08:00", "2026-12-07T08:30", "2026-12-07T09:00", "2026-12-07T09:30")
    );
  });

  it("needs the act's whole duration inside the same range", () => {
    // 09:00 to 11:00: a 60-minute act at 09:00 and 10:00.
    expect(computeFreeSlots(input({ durationMinutes: 60 }))).toEqual(
      at("2026-12-07T08:00", "2026-12-07T09:00")
    );
    // 45 minutes: 09:00, 09:45; 10:30 would end 11:15.
    expect(computeFreeSlots(input({ durationMinutes: 45 }))).toEqual(
      at("2026-12-07T08:00", "2026-12-07T08:45")
    );
  });

  it("offers nothing for an act longer than the working range", () => {
    expect(
      computeFreeSlots(
        input({
          rules: [{ weekday: 1, startTime: "09:00", endTime: "10:00" }],
          durationMinutes: 90,
        })
      )
    ).toEqual([]);
  });

  it("offers an act exactly as long as the range once", () => {
    expect(
      computeFreeSlots(
        input({
          rules: [{ weekday: 1, startTime: "09:00", endTime: "10:00" }],
          durationMinutes: 60,
        })
      )
    ).toEqual(at("2026-12-07T08:00"));
  });

  it("never joins two ranges of a day for one slot", () => {
    expect(
      computeFreeSlots(
        input({
          rules: [
            { weekday: 1, startTime: "09:00", endTime: "10:00" },
            { weekday: 1, startTime: "10:30", endTime: "11:30" },
          ],
          durationMinutes: 90,
        })
      )
    ).toEqual([]);
  });

  it("09:00 to 12:00 with nothing booked: 60 minutes at 09:00, 10:00, 11:00; 45 at 09:00, 09:45, 10:30, 11:15", () => {
    const rules = [{ weekday: 1, startTime: "09:00", endTime: "12:00" }];
    expect(computeFreeSlots(input({ rules, durationMinutes: 60 }))).toEqual(
      at("2026-12-07T08:00", "2026-12-07T09:00", "2026-12-07T10:00")
    );
    expect(computeFreeSlots(input({ rules, durationMinutes: 45 }))).toEqual(
      at("2026-12-07T08:00", "2026-12-07T08:45", "2026-12-07T09:30", "2026-12-07T10:15")
    );
  });

  it("steps by any act length: 15, 20 and 60 minutes in one hour", () => {
    const rules = [{ weekday: 1, startTime: "09:00", endTime: "10:00" }];
    expect(computeFreeSlots(input({ rules, durationMinutes: 15 }))).toEqual(
      at("2026-12-07T08:00", "2026-12-07T08:15", "2026-12-07T08:30", "2026-12-07T08:45")
    );
    expect(computeFreeSlots(input({ rules, durationMinutes: 20 }))).toEqual(
      at("2026-12-07T08:00", "2026-12-07T08:20", "2026-12-07T08:40")
    );
    expect(computeFreeSlots(input({ rules, durationMinutes: 60 }))).toEqual(
      at("2026-12-07T08:00")
    );
  });

  it("an act stored with a duration off 5 minutes (32) steps by 35 and stays on 5-minute clock times", () => {
    const starts = computeFreeSlots(input({ durationMinutes: 32 }));
    // 09:00 to 11:00 in Tunis is 08:00Z to 10:00Z: 08:00, 08:35, 09:10 fit (09:10 + 32 = 09:42);
    // 09:45 does not (10:17).
    expect(starts).toEqual(at("2026-12-07T08:00", "2026-12-07T08:35", "2026-12-07T09:10"));
    // Neighbouring offers share no index unit, and none overlap in time.
    const units = starts.map((start) => {
      const from = new Date(start);
      return occupiedSlotStarts(from, new Date(from.getTime() + 32 * 60_000)).map((unit) => unit.getTime());
    });
    for (let index = 1; index < units.length; index++)
      expect(units[index].filter((unit) => units[index - 1].includes(unit))).toEqual([]);
  });

  it("an act of 32 minutes after an appointment ending at 08:32Z starts at 08:35Z", () => {
    expect(
      computeFreeSlots(
        input({
          durationMinutes: 32,
          appointments: [booked("2026-12-07T08:00:00.000Z", "2026-12-07T08:32:00.000Z")],
        })
      )[0]
    ).toBe("2026-12-07T08:35:00.000Z");
  });

  it("starts each range at its own start, on any 5-minute clock time", () => {
    expect(
      computeFreeSlots(
        input({
          rules: [
            { weekday: 1, startTime: "08:05", endTime: "09:05" },
            { weekday: 1, startTime: "14:10", endTime: "15:00" },
          ],
          durationMinutes: 25,
        })
      )
    ).toEqual(
      at("2026-12-07T07:05", "2026-12-07T07:30", "2026-12-07T13:10", "2026-12-07T13:35")
    );
  });

  it("offers every range of a day, sorted", () => {
    expect(
      computeFreeSlots(
        input({
          rules: [
            { weekday: 1, startTime: "14:00", endTime: "15:00" },
            { weekday: 1, startTime: "09:00", endTime: "10:00" },
          ],
        })
      )
    ).toEqual(
      at("2026-12-07T08:00", "2026-12-07T08:30", "2026-12-07T13:00", "2026-12-07T13:30")
    );
  });

  it("offers nothing on a weekday without hours, or for a week with no hours", () => {
    expect(
      computeFreeSlots(input({ rules: [{ weekday: 2, startTime: "09:00", endTime: "10:00" }] }))
    ).toEqual([]);
    expect(computeFreeSlots(input({ rules: [], days: 14 }))).toEqual([]);
  });

  it("maps weekday 0 to Sunday", () => {
    expect(
      computeFreeSlots(
        input({
          rules: [{ weekday: 0, startTime: "09:00", endTime: "09:30" }],
          fromDate: "2026-12-06",
        })
      )
    ).toEqual(at("2026-12-06T08:00"));
  });

  it("covers several days in order, each weekday with its own hours", () => {
    expect(
      computeFreeSlots(
        input({
          rules: [
            { weekday: 2, startTime: "08:00", endTime: "08:30" },
            { weekday: 1, startTime: "17:00", endTime: "17:30" },
          ],
          days: 8,
        })
      )
    ).toEqual(
      at("2026-12-07T16:00", "2026-12-08T07:00", "2026-12-14T16:00")
    );
  });

  it("handles a range that starts before midnight UTC (Tunis 00:00 is 23:00 UTC)", () => {
    expect(
      computeFreeSlots(
        input({ rules: [{ weekday: 1, startTime: "00:00", endTime: "01:00" }] })
      )
    ).toEqual(at("2026-12-06T23:00", "2026-12-06T23:30"));
  });

  it("answers ISO strings without duplicates", () => {
    const slots = computeFreeSlots(input({ days: 7 }));
    expect(new Set(slots).size).toBe(slots.length);
    for (const slot of slots) expect(new Date(slot).toISOString()).toBe(slot);
  });
});

describe("computeFreeSlots: closed days", () => {
  const range = (fromDate: string, toDate: string) => [{ fromDate, toDate }];

  it("offers nothing on a closed day, including both ends of the range", () => {
    expect(computeFreeSlots(input({ exceptions: range(MONDAY, MONDAY) }))).toEqual([]);
    expect(computeFreeSlots(input({ exceptions: range("2026-12-01", MONDAY) }))).toEqual([]);
    expect(computeFreeSlots(input({ exceptions: range(MONDAY, "2026-12-20") }))).toEqual([]);
  });

  it("offers the days just before and just after a closed range", () => {
    expect(computeFreeSlots(input({ exceptions: range("2026-12-01", "2026-12-06") }))).toHaveLength(4);
    expect(computeFreeSlots(input({ exceptions: range("2026-12-08", "2026-12-20") }))).toHaveLength(4);
  });

  it("closes only the days of the range when asked for several days", () => {
    const rules = [1, 2, 3, 4].map((weekday) => ({
      weekday,
      startTime: "09:00",
      endTime: "09:30",
    }));
    expect(
      computeFreeSlots(
        input({ rules, days: 4, exceptions: range("2026-12-08", "2026-12-09") })
      )
    ).toEqual(at("2026-12-07T08:00", "2026-12-10T08:00"));
  });

  it("closes by the local date: a Tunis day starting at 23:00 UTC the day before", () => {
    expect(
      computeFreeSlots(
        input({
          rules: [{ weekday: 1, startTime: "00:00", endTime: "00:30" }],
          exceptions: range(MONDAY, MONDAY),
        })
      )
    ).toEqual([]);
  });
});

describe("computeFreeSlots: appointments", () => {
  it("after a 30-minute appointment at 09:00, a 60-minute act is offered at 09:30 and 10:30 (09:00 to 12:00)", () => {
    expect(
      computeFreeSlots(
        input({
          rules: [{ weekday: 1, startTime: "09:00", endTime: "12:00" }],
          durationMinutes: 60,
          appointments: [booked("2026-12-07T08:00:00Z", "2026-12-07T08:30:00Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:30", "2026-12-07T09:30"));
  });

  it("starts again where an appointment ends, rounded up to the next 5-minute clock time", () => {
    // Booked 09:00 to 09:32: the next start is 09:35, then 10:05 (10:35 would end 11:05).
    expect(
      computeFreeSlots(
        input({
          appointments: [booked("2026-12-07T08:00:00Z", "2026-12-07T08:32:00Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:35", "2026-12-07T09:05"));
    // An end on a 5-minute clock time is kept as it is.
    expect(
      computeFreeSlots(
        input({
          appointments: [booked("2026-12-07T08:00:00Z", "2026-12-07T08:35:00Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:35", "2026-12-07T09:05"));
    // A few seconds past a 5-minute clock time already round up.
    expect(
      computeFreeSlots(
        input({
          appointments: [booked("2026-12-07T08:00:00Z", "2026-12-07T08:35:01Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:40", "2026-12-07T09:10"));
  });

  it("splits a range around an appointment in the middle: before it from the range's start, after it from its end", () => {
    // 09:00 to 12:00, booked 10:10 to 10:40, a 45-minute act: 09:00 (09:45
    // would end 10:30, into the appointment), then 10:40 and 11:25 would end
    // 12:10, so only 10:40.
    expect(
      computeFreeSlots(
        input({
          rules: [{ weekday: 1, startTime: "09:00", endTime: "12:00" }],
          durationMinutes: 45,
          appointments: [booked("2026-12-07T09:10:00Z", "2026-12-07T09:40:00Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:00", "2026-12-07T09:40"));
  });

  it("offers nothing in a free interval shorter than the act", () => {
    // 09:00 to 11:00, booked 09:30 to 10:30: two free half hours.
    const appointments = [booked("2026-12-07T08:30:00Z", "2026-12-07T09:30:00Z")];
    expect(computeFreeSlots(input({ durationMinutes: 45, appointments }))).toEqual([]);
    expect(computeFreeSlots(input({ durationMinutes: 30, appointments }))).toEqual(
      at("2026-12-07T08:00", "2026-12-07T09:30")
    );
  });

  it("packs appointments back to back: two acts of different lengths", () => {
    const rules = [{ weekday: 1, startTime: "09:00", endTime: "12:00" }];
    // A 45-minute booking at 09:00 leaves 09:45 for a 60-minute act: 09:45, 10:45.
    expect(
      computeFreeSlots(
        input({
          rules,
          durationMinutes: 60,
          appointments: [booked("2026-12-07T08:00:00Z", "2026-12-07T08:45:00Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:45", "2026-12-07T09:45"));
  });

  it("joins overlapping appointments into one busy time", () => {
    expect(
      computeFreeSlots(
        input({
          appointments: [
            booked("2026-12-07T08:20:00Z", "2026-12-07T08:50:00Z"),
            booked("2026-12-07T08:00:00Z", "2026-12-07T08:30:00Z"),
          ],
        })
      )
    ).toEqual(at("2026-12-07T08:50", "2026-12-07T09:20"));
  });

  it("is not moved by an appointment that ends before the range or starts after it", () => {
    expect(
      computeFreeSlots(
        input({
          appointments: [
            booked("2026-12-07T07:00:00Z", "2026-12-07T08:00:00Z"),
            booked("2026-12-07T10:00:00Z", "2026-12-07T11:00:00Z"),
          ],
        })
      )
    ).toEqual(
      at("2026-12-07T08:00", "2026-12-07T08:30", "2026-12-07T09:00", "2026-12-07T09:30")
    );
  });

  it("starts after an appointment that began before the range", () => {
    expect(
      computeFreeSlots(
        input({
          appointments: [booked("2026-12-07T07:30:00Z", "2026-12-07T08:10:00Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:10", "2026-12-07T08:40", "2026-12-07T09:10"));
  });

  it("allows back-to-back slots around an appointment and blocks the one it covers", () => {
    expect(
      computeFreeSlots(
        input({
          appointments: [booked("2026-12-07T08:30:00Z", "2026-12-07T09:00:00Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:00", "2026-12-07T09:00", "2026-12-07T09:30"));
  });

  it("never offers a start whose act an appointment overlaps, even partly", () => {
    // Booked 09:10 to 09:20: nothing fits before it; 09:20, 09:50, 10:20 after.
    expect(
      computeFreeSlots(
        input({
          appointments: [booked("2026-12-07T08:10:00Z", "2026-12-07T08:20:00Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:20", "2026-12-07T08:50", "2026-12-07T09:20"));
    // Booked 09:20 to 09:40: 09:40 and 10:10 (10:40 would end 11:10).
    expect(
      computeFreeSlots(
        input({
          appointments: [booked("2026-12-07T08:20:00Z", "2026-12-07T08:40:00Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:40", "2026-12-07T09:10"));
  });

  it("blocks every start whose act would run into an appointment", () => {
    expect(
      computeFreeSlots(
        input({
          durationMinutes: 60,
          appointments: [booked("2026-12-07T09:15:00Z", "2026-12-07T09:30:00Z")],
        })
      )
    ).toEqual(at("2026-12-07T08:00"));
  });

  it("is blocked by an appointment without a doctor, whoever the doctor is", () => {
    const appointments = [
      booked("2026-12-07T08:00:00Z", "2026-12-07T08:30:00Z", { doctorId: undefined }),
      booked("2026-12-07T08:30:00Z", "2026-12-07T09:00:00Z", { doctorId: null }),
    ];
    expect(computeFreeSlots(input({ appointments }))).toEqual(
      at("2026-12-07T09:00", "2026-12-07T09:30")
    );
    expect(computeFreeSlots(input({ appointments, doctorId: OTHER_DOCTOR }))).toEqual(
      at("2026-12-07T09:00", "2026-12-07T09:30")
    );
  });

  it("is not blocked by another doctor's appointment", () => {
    expect(
      computeFreeSlots(
        input({
          appointments: [
            booked("2026-12-07T08:00:00Z", "2026-12-07T10:00:00Z", { doctorId: OTHER_DOCTOR }),
          ],
        })
      )
    ).toHaveLength(4);
  });

  it.each([
    APPOINTMENT_STATUS.CANCELLED,
    APPOINTMENT_STATUS.NO_SHOW,
    APPOINTMENT_STATUS.COMPLETED,
  ])("is not blocked by a %s appointment, even one in the future", (status) => {
    expect(
      computeFreeSlots(
        input({
          appointments: [booked("2026-12-07T08:00:00Z", "2026-12-07T10:00:00Z", { status })],
        })
      )
    ).toHaveLength(4);
  });
});

describe("computeFreeSlots: notice and horizon", () => {
  it("offers a slot starting exactly at now + minimum notice, not one a millisecond earlier", () => {
    const now = new Date("2026-12-07T07:00:00.000Z");
    expect(computeFreeSlots(input({ now, minNoticeMinutes: 60 }))[0]).toBe(
      "2026-12-07T08:00:00.000Z"
    );
    expect(
      computeFreeSlots(input({ now: new Date("2026-12-07T07:00:00.001Z"), minNoticeMinutes: 60 }))[0]
    ).toBe("2026-12-07T08:30:00.000Z");
  });

  it("skips a start before now + notice without moving the others of its interval", () => {
    // 09:00 to 12:00, a 60-minute act, earliest 09:30: 10:00 and 11:00, not 09:30.
    expect(
      computeFreeSlots(
        input({
          rules: [{ weekday: 1, startTime: "09:00", endTime: "12:00" }],
          durationMinutes: 60,
          now: new Date("2026-12-07T07:30:00.000Z"),
          minNoticeMinutes: 60,
        })
      )
    ).toEqual(at("2026-12-07T09:00", "2026-12-07T10:00"));
  });

  it("never offers a slot in the past", () => {
    expect(
      computeFreeSlots(input({ now: new Date("2026-12-07T09:15:00.000Z") }))
    ).toEqual(at("2026-12-07T09:30"));
  });

  it("offers the last day of the horizon and nothing after it", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    expect(computeFreeSlots(input({ now, horizonDays: 6 }))).toHaveLength(4);
    expect(computeFreeSlots(input({ now, horizonDays: 5 }))).toEqual([]);
  });

  it("counts the horizon from today in the practice's time zone, not in UTC", () => {
    // 23:30 UTC on 30 November is already 1 December in Tunis.
    const now = new Date("2026-11-30T23:30:00.000Z");
    expect(computeFreeSlots(input({ now, horizonDays: 6 }))).toHaveLength(4);
    // In New York it is still 30 November, so 7 December is 7 days ahead.
    expect(
      computeFreeSlots(input({ now, horizonDays: 6, timezone: "America/New_York" }))
    ).toEqual([]);
  });
});

describe("computeFreeSlots: daylight-saving time", () => {
  const sunday = (startTime: string, endTime: string) => [
    { weekday: 0, startTime, endTime },
  ];

  it("Berlin, clocks forward (29 March 2026): the missing hour gives no slot", () => {
    expect(
      computeFreeSlots(
        input({ timezone: "Europe/Berlin", fromDate: "2026-03-29", rules: sunday("01:00", "04:00"), now: new Date("2026-03-01T00:00:00Z") })
      )
    ).toEqual(
      at("2026-03-29T00:00", "2026-03-29T00:30", "2026-03-29T01:00", "2026-03-29T01:30")
    );
  });

  it("Berlin, clocks forward: the day's other slots keep their UTC instants", () => {
    const now = new Date("2026-03-01T00:00:00Z");
    expect(
      computeFreeSlots(
        input({ timezone: "Europe/Berlin", fromDate: "2026-03-29", rules: sunday("09:00", "10:00"), now })
      )
    ).toEqual(at("2026-03-29T07:00", "2026-03-29T07:30"));
    expect(
      computeFreeSlots(
        input({
          timezone: "Europe/Berlin",
          fromDate: "2026-03-28",
          days: 2,
          rules: [
            { weekday: 6, startTime: "09:00", endTime: "09:30" },
            { weekday: 0, startTime: "09:00", endTime: "09:30" },
          ],
          now,
        })
      )
    ).toEqual(at("2026-03-28T08:00", "2026-03-29T07:00"));
  });

  it("Berlin, clocks forward: an act fits and steps by real time across the jump", () => {
    // 01:00 CET + 60 real minutes is 03:00 CEST, + 60 more is 04:00 CEST:
    // 01:00 to 04:00 local holds two real hours that day.
    expect(
      computeFreeSlots(
        input({
          timezone: "Europe/Berlin",
          fromDate: "2026-03-29",
          rules: sunday("01:00", "04:00"),
          durationMinutes: 60,
          now: new Date("2026-03-01T00:00:00Z"),
        })
      )
    ).toEqual(at("2026-03-29T00:00", "2026-03-29T01:00"));
    // 45 minutes: 01:00 and 01:45 CET; 01:30 UTC (03:30 CEST) would end after 04:00.
    expect(
      computeFreeSlots(
        input({
          timezone: "Europe/Berlin",
          fromDate: "2026-03-29",
          rules: sunday("01:00", "04:00"),
          durationMinutes: 45,
          now: new Date("2026-03-01T00:00:00Z"),
        })
      )
    ).toEqual(at("2026-03-29T00:00", "2026-03-29T00:45"));
    // 01:00 to 03:00 local lasts one real hour that day.
    expect(
      computeFreeSlots(
        input({
          timezone: "Europe/Berlin",
          fromDate: "2026-03-29",
          rules: sunday("01:00", "03:00"),
          durationMinutes: 90,
          now: new Date("2026-03-01T00:00:00Z"),
        })
      )
    ).toEqual([]);
  });

  it("Berlin, clocks back (25 October 2026): a repeated time gives one slot per real instant", () => {
    expect(
      computeFreeSlots(
        input({
          timezone: "Europe/Berlin",
          fromDate: "2026-10-25",
          rules: sunday("01:00", "04:00"),
          now: new Date("2026-10-01T00:00:00Z"),
        })
      )
    ).toEqual(
      at(
        "2026-10-24T23:00",
        "2026-10-24T23:30",
        "2026-10-25T00:00",
        "2026-10-25T00:30",
        "2026-10-25T01:00",
        "2026-10-25T01:30",
        "2026-10-25T02:00",
        "2026-10-25T02:30"
      )
    );
  });

  it("Berlin, clocks back: a slot never spans local times outside the range", () => {
    // 02:30-04:00 local: 00:30-01:00 UTC (summer time), then 01:30-03:00 UTC.
    // Each piece is stepped from its own start: 60 minutes fit once in the
    // second (01:30 UTC; 02:30 UTC would end at 03:30).
    expect(
      computeFreeSlots(
        input({
          timezone: "Europe/Berlin",
          fromDate: "2026-10-25",
          rules: sunday("02:30", "04:00"),
          durationMinutes: 60,
          now: new Date("2026-10-01T00:00:00Z"),
        })
      )
    ).toEqual(at("2026-10-25T01:30"));
    expect(
      computeFreeSlots(
        input({
          timezone: "Europe/Berlin",
          fromDate: "2026-10-25",
          rules: sunday("02:30", "04:00"),
          durationMinutes: 30,
          now: new Date("2026-10-01T00:00:00Z"),
        })
      )
    ).toEqual(at("2026-10-25T00:30", "2026-10-25T01:30", "2026-10-25T02:00", "2026-10-25T02:30"));
  });

  it("Berlin, clocks back: the day's other slots keep their UTC instants", () => {
    expect(
      computeFreeSlots(
        input({
          timezone: "Europe/Berlin",
          fromDate: "2026-10-25",
          rules: sunday("09:00", "10:00"),
          now: new Date("2026-10-01T00:00:00Z"),
        })
      )
    ).toEqual(at("2026-10-25T08:00", "2026-10-25T08:30"));
  });

  it("Berlin, clocks back: an appointment blocks only the instant it covers", () => {
    expect(
      computeFreeSlots(
        input({
          timezone: "Europe/Berlin",
          fromDate: "2026-10-25",
          rules: sunday("02:00", "03:00"),
          appointments: [booked("2026-10-25T00:00:00Z", "2026-10-25T00:30:00Z")],
          now: new Date("2026-10-01T00:00:00Z"),
        })
      )
    ).toEqual(at("2026-10-25T00:30", "2026-10-25T01:00", "2026-10-25T01:30"));
  });

  it("New York (west of UTC): evening hours cross midnight UTC", () => {
    expect(
      computeFreeSlots(
        input({
          timezone: "America/New_York",
          rules: [{ weekday: 1, startTime: "18:00", endTime: "20:00" }],
        })
      )
    ).toEqual(
      at("2026-12-07T23:00", "2026-12-07T23:30", "2026-12-08T00:00", "2026-12-08T00:30")
    );
  });

  it("New York, clocks forward (8 March 2026)", () => {
    expect(
      computeFreeSlots(
        input({
          timezone: "America/New_York",
          fromDate: "2026-03-08",
          rules: sunday("01:00", "04:00"),
          now: new Date("2026-03-01T00:00:00Z"),
        })
      )
    ).toEqual(
      at("2026-03-08T06:00", "2026-03-08T06:30", "2026-03-08T07:00", "2026-03-08T07:30")
    );
  });

  it("New York, clocks back (1 November 2026)", () => {
    expect(
      computeFreeSlots(
        input({
          timezone: "America/New_York",
          fromDate: "2026-11-01",
          rules: sunday("00:30", "02:30"),
          now: new Date("2026-10-01T00:00:00Z"),
        })
      )
    ).toEqual(
      at(
        "2026-11-01T04:30",
        "2026-11-01T05:00",
        "2026-11-01T05:30",
        "2026-11-01T06:00",
        "2026-11-01T06:30",
        "2026-11-01T07:00"
      )
    );
  });

  it("Tunis has no daylight-saving time: the same UTC hours all year", () => {
    const rules = [{ weekday: 0, startTime: "09:00", endTime: "09:30" }];
    for (const fromDate of ["2026-03-29", "2026-07-05", "2026-10-25"])
      expect(
        computeFreeSlots(
          input({ rules, fromDate, now: new Date(`${fromDate.slice(0, 7)}-01T00:00:00Z`) })
        )
      ).toEqual([`${fromDate}T08:00:00.000Z`]);
  });
});

describe("computeFreeSlots: impossible input is refused", () => {
  it.each<[string, Partial<SlotInput>]>([
    ["an unknown time zone", { timezone: "Mars/Olympus" }],
    ["a duration of 0", { durationMinutes: 0 }],
    ["a duration over 480", { durationMinutes: 481 }],
    ["a duration that is not whole", { durationMinutes: 30.5 }],
    ["0 days", { days: 0 }],
    ["too many days", { days: 367 }],
    ["a horizon of 0", { horizonDays: 0 }],
    ["a negative notice", { minNoticeMinutes: -1 }],
    ["a date that does not exist", { fromDate: "2026-02-30" }],
    ["a date in another format", { fromDate: "07/12/2026" }],
    ["an invalid now", { now: new Date("nope") }],
    ["no doctor", { doctorId: "" }],
    ["a weekday of 7", { rules: [{ weekday: 7, startTime: "09:00", endTime: "10:00" }] }],
    ["a time without two digits", { rules: [{ weekday: 1, startTime: "9:00", endTime: "10:00" }] }],
    ["24:00", { rules: [{ weekday: 1, startTime: "09:00", endTime: "24:00" }] }],
    ["an end before the start", { rules: [{ weekday: 1, startTime: "10:00", endTime: "09:00" }] }],
    ["an empty range", { rules: [{ weekday: 1, startTime: "10:00", endTime: "10:00" }] }],
    ["a start off 5-minute clock times", { rules: [{ weekday: 1, startTime: "09:07", endTime: "10:00" }] }],
    ["an end off 5-minute clock times", { rules: [{ weekday: 1, startTime: "09:00", endTime: "10:01" }] }],
    [
      "overlapping ranges",
      {
        rules: [
          { weekday: 1, startTime: "09:00", endTime: "11:00" },
          { weekday: 1, startTime: "10:00", endTime: "12:00" },
        ],
      },
    ],
    [
      "touching ranges",
      {
        rules: [
          { weekday: 1, startTime: "09:00", endTime: "10:00" },
          { weekday: 1, startTime: "10:00", endTime: "12:00" },
        ],
      },
    ],
    ["a closed range ending before it starts", { exceptions: [{ fromDate: "2026-12-08", toDate: "2026-12-07" }] }],
    ["a closed range with a bad date", { exceptions: [{ fromDate: "2026-13-01", toDate: "2026-12-07" }] }],
    [
      "an appointment ending before it starts",
      { appointments: [booked("2026-12-07T09:00:00Z", "2026-12-07T08:00:00Z")] },
    ],
    [
      "an appointment with a bad date",
      { appointments: [{ startsAt: "nope", endsAt: "nope", status: "BOOKED" }] },
    ],
  ])("refuses %s", (_name, overrides) => {
    expect(() => computeFreeSlots(input(overrides))).toThrow(SlotInputError);
  });

  it("accepts the same ranges on two different weekdays", () => {
    expect(() =>
      computeFreeSlots(
        input({
          rules: [
            { weekday: 1, startTime: "09:00", endTime: "10:00" },
            { weekday: 2, startTime: "09:00", endTime: "10:00" },
          ],
        })
      )
    ).not.toThrow();
  });
});

describe("helpers", () => {
  it("blocksDoctor: only BOOKED, and only without a doctor or for the same doctor", () => {
    const base = { startsAt: new Date(), endsAt: new Date(), status: "BOOKED" };
    expect(blocksDoctor(base, DOCTOR)).toBe(true);
    expect(blocksDoctor({ ...base, doctorId: DOCTOR }, DOCTOR)).toBe(true);
    expect(blocksDoctor({ ...base, doctorId: OTHER_DOCTOR }, DOCTOR)).toBe(false);
    expect(blocksDoctor({ ...base, status: "COMPLETED" }, DOCTOR)).toBe(false);
  });

  it("parseClockTime, parseLocalDate and localDateOf", () => {
    expect(parseClockTime("09:30")).toBe(570);
    expect(parseClockTime("23:59")).toBe(1439);
    expect(parseClockTime("24:00")).toBeNull();
    expect(parseLocalDate("1970-01-02")).toBe(1);
    expect(parseLocalDate("2024-02-29")).not.toBeNull();
    expect(parseLocalDate("2026-02-29")).toBeNull();
    expect(localDateOf(new Date("2026-11-30T23:30:00Z"), "Africa/Tunis")).toBe("2026-12-01");
    expect(localDateOf(new Date("2026-11-30T23:30:00Z"), "America/New_York")).toBe("2026-11-30");
  });

  it("isSupportedTimeZone uses the platform's list", () => {
    expect(isSupportedTimeZone("Africa/Tunis")).toBe(true);
    expect(isSupportedTimeZone("Europe/Berlin")).toBe(true);
    expect(isSupportedTimeZone("Mars/Olympus")).toBe(false);
    expect(isSupportedTimeZone(42)).toBe(false);
  });
});
