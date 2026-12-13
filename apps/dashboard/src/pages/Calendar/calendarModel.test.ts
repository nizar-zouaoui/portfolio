import type { CalendarAppointment } from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { describe, expect, it } from "vitest";

import {
  agendaRows,
  complement,
  dayModel,
  isOutsideHours,
  slotStarts,
} from "./calendarModel";
import { zonedInstant } from "./calendarTime";

const ZONE = "UTC";
const DATE = "2026-12-02"; // a Wednesday
const span = { start: 8 * 60, end: 18 * 60 };
const rules = [
  { weekday: 3, startTime: "09:00", endTime: "12:00" },
  { weekday: 3, startTime: "14:00", endTime: "17:00" },
];

const appointment = (
  from: string,
  to: string,
  over: Partial<CalendarAppointment> = {},
): CalendarAppointment => ({
  _id: `${from}-${to}`,
  startsAt: `${DATE}T${from}:00.000Z`,
  endsAt: `${DATE}T${to}:00.000Z`,
  status: APPOINTMENT_STATUS.BOOKED,
  source: APPOINTMENT_SOURCE.PRACTICE,
  doctorId: "d",
  medicalHistoryId: null,
  acts: [],
  patientName: "Ann Lee",
  patientNote: null,
  ...over,
});

const model = (appointments: CalendarAppointment[], over = {}) =>
  dayModel({
    date: DATE,
    span,
    timeZone: ZONE,
    appointments,
    hoursKnown: true,
    rules,
    exceptions: [],
    ...over,
  });

describe("calendarModel", () => {
  it("draws the time around the working hours closed", () => {
    expect(complement([{ start: 540, end: 720 }], span)).toEqual([
      { start: 480, end: 540 },
      { start: 720, end: 1080 },
    ]);
    const day = model([]);
    expect(day.closed).toEqual([
      { start: 480, end: 540 },
      { start: 720, end: 840 },
      { start: 1020, end: 1080 },
    ]);
    expect(day.fullyClosed).toBe(false);
  });

  it("says a closed period's reason once", () => {
    const day = model([], {
      exceptions: [{ fromDate: DATE, toDate: DATE, reason: "Training day" }],
    });
    expect(day.fullyClosed).toBe(true);
    expect(day.closedLabel).toBe("Closed: Training day");
    expect(day.closed).toEqual([span]);
  });

  it("offers a slot on every free future half hour, never under a block", () => {
    const day = model([appointment("09:00", "10:00")]);
    const now = zonedInstant(DATE, 8 * 60 + 40, ZONE);
    const slots = slotStarts(day, span, now, ZONE);
    expect(slots[0]).toBe(10 * 60);
    expect(slots).not.toContain(9 * 60 + 30);
    expect(slots[slots.length - 1]).toBe(17 * 60 + 30);
  });

  it("knows a start outside the working hours", () => {
    const day = model([]);
    expect(isOutsideHours(day, 9 * 60)).toBe(false);
    expect(isOutsideHours(day, 12 * 60 + 30)).toBe(true);
    expect(isOutsideHours(model([], { hoursKnown: false }), 7 * 60)).toBe(false);
  });

  it("lists a day in time order with its free stretches and the closed time between", () => {
    const day = model([
      appointment("09:00", "09:30"),
      appointment("10:00", "11:00", {
        status: APPOINTMENT_STATUS.CANCELLED,
      }),
      appointment("11:00", "11:30"),
    ]);
    const rows = agendaRows({ day, span, nowMinutes: null }).map(
      (row) => `${row.kind} ${row.start}-${row.end}`,
    );
    expect(rows).toEqual([
      "block 540-570",
      "free 570-660",
      "block 600-660",
      "block 660-690",
      "free 690-720",
      "closed 720-840",
      "free 840-1020",
    ]);
  });

  it("offers no free time before now, and one outside the hours on a closed day", () => {
    const today = model([]);
    expect(
      agendaRows({ day: today, span, nowMinutes: 15 * 60 + 10 })
        .filter((row) => row.kind === "free")
        .map((row) => row.start),
    ).toEqual([15 * 60 + 30]);
    const closed = model([], {
      exceptions: [{ fromDate: DATE, toDate: DATE }],
    });
    expect(agendaRows({ day: closed, span, nowMinutes: null })).toEqual([
      { kind: "closed", start: 480, end: 1080, label: "Closed" },
      { kind: "free", start: 480, end: 510, outside: true },
    ]);
  });
});
