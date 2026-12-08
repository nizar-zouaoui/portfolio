import type {
  CalendarAppointment,
  IBookingSettings,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  makeAvailabilityException,
  makePatient,
  paged,
} from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { makeClaims } from "testing/token";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { privateLinks } from "Wrappers/PrivateRoutes";

import { calendarLinks, calendarRoutes } from ".";
import { PX_PER_MINUTE } from "./CalendarGrid";

vi.mock("sdks", async () => (await import("testing/sdkMock")).sdkModule());

const sdk = sdkMock.medicalHistoriesSDK;
const patients = sdkMock.patientsSDK;

const PRACTICE_ID = "000000000000000000000001";
const access = (...entries: [string, string][]) =>
  entries.map(([resource, accessPrivilege]) => ({ resource, accessPrivilege }));
const doctor = makeClaims({
  userId: "u2",
  practiceId: PRACTICE_ID,
  role: {
    name: "DOCTOR",
    accessResources: access(
      ["PATIENTS", "READ_ALL"],
      ["APPOINTMENTS", "READ"],
      ["APPOINTMENTS", "WRITE"],
      ["AVAILABILITY", "READ"],
    ),
  },
});
const reader = makeClaims({
  userId: "u4",
  practiceId: PRACTICE_ID,
  role: {
    name: "READER",
    accessResources: access(["PATIENTS", "READ_ALL"], ["APPOINTMENTS", "READ"]),
  },
});

// Tokyo (UTC+9, no clock change): never the test machine's zone.
const ZONE = "Asia/Tokyo";
const settings: IBookingSettings = {
  timezone: ZONE,
  horizonDays: 60,
  minNoticeMinutes: 120,
  cancellationDeadlineHours: 24,
  onlineBookingEnabled: true,
  practiceSuspended: false,
};

const appointment = (
  over: Partial<CalendarAppointment> = {},
): CalendarAppointment => ({
  _id: "65f0000000000000000000a1",
  startsAt: "2026-12-02T00:00:00.000Z", // Wednesday 09:00 in Tokyo
  endsAt: "2026-12-02T00:30:00.000Z",
  status: APPOINTMENT_STATUS.BOOKED,
  source: APPOINTMENT_SOURCE.PRACTICE,
  doctorId: "u2",
  medicalHistoryId: "65f00000000000000000aa01",
  acts: [{ id: "a1", name: "Check-up" }],
  patientName: null,
  patientNote: null,
  ...over,
});

const practiceMade = appointment();
const online = appointment({
  _id: "65f0000000000000000000b1",
  startsAt: "2026-12-02T00:15:00.000Z", // 09:15 to 09:45: overlaps the first
  endsAt: "2026-12-02T00:45:00.000Z",
  source: APPOINTMENT_SOURCE.ONLINE,
  medicalHistoryId: null,
  acts: [{ id: "a2", name: "Cleaning" }],
  patientName: "Leila Mansouri",
  patientNote: "First visit",
});
const cancelled = appointment({
  _id: "65f0000000000000000000c1",
  startsAt: "2026-12-03T01:00:00.000Z", // Thursday 10:00
  endsAt: "2026-12-03T01:30:00.000Z",
  status: APPOINTMENT_STATUS.CANCELLED,
});
const completed = appointment({
  _id: "65f0000000000000000000d1",
  startsAt: "2026-11-30T02:00:00.000Z", // Monday 11:00
  endsAt: "2026-11-30T02:30:00.000Z",
  status: APPOINTMENT_STATUS.COMPLETED,
});

const record = makePatient({
  _id: "65f0000000000000000000e1",
  fullName: "Ann Lee",
  medicalHistoryId: "65f00000000000000000aa01",
});

const open = (route = "/calendar?view=week&date=2026-12-02", claims = doctor) =>
  renderRoutes(
    [
      { path: "/calendar", children: calendarRoutes },
      { path: "/online-bookings", element: <h1>Online bookings page</h1> },
      {
        path: "/patients/:id/medical-histories",
        element: <h1>Patient record page</h1>,
      },
      { path: "/patients/add", element: <h1>Add patient page</h1> },
      {
        path: "/patients/:id/medical-histories/:mh/appointments/add",
        element: <h1>Add appointment page</h1>,
      },
      {
        path: "/patients/:id/medical-histories/:mh/appointments/edit/:appointmentId",
        element: <h1>Edit appointment page</h1>,
      },
    ],
    { route, auth: { claims } },
  );

const block = (name: RegExp) => screen.findByRole("button", { name });
const searchOf = (router: ReturnType<typeof open>["router"]) =>
  Object.fromEntries(new URLSearchParams(router.state.location.search));

beforeEach(() => {
  // Now: Tuesday 1 December 2026, 19:00 in Tokyo.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-01T10:00:00.000Z"));
  sdk.getBookingSettings.mockResolvedValue(settings);
  sdk.getMyAvailability.mockResolvedValue({
    rules: [
      { weekday: 1, startTime: "09:00", endTime: "12:00" },
      { weekday: 3, startTime: "09:00", endTime: "12:00" },
      { weekday: 3, startTime: "14:00", endTime: "17:00" },
    ],
  });
  sdk.getMyAvailabilityExceptions.mockResolvedValue([
    makeAvailabilityException({
      _id: "x1",
      fromDate: "2026-12-04",
      toDate: "2026-12-04",
      reason: "Training",
    }),
  ]);
  sdk.getCalendarAppointments.mockResolvedValue({
    from: "",
    to: "",
    items: [practiceMade, online, cancelled, completed],
    truncated: false,
  });
  patients.getPatientData.mockImplementation(async ({ query }) =>
    query.medicalHistoryIds
      ? paged([record])
      : paged(String(query.keyword).startsWith("Ann") ? [record] : []),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("Calendar: navigation entry", () => {
  it("is a menu entry for READ on APPOINTMENTS, right after Online bookings", () => {
    expect(calendarLinks).toEqual([
      expect.objectContaining({
        pageName: "Calendar",
        path: "/calendar",
        requires: { privilege: "READ", resource: "APPOINTMENTS" },
      }),
    ]);
    const names = privateLinks.map((link) => link.pageName);
    expect(names.indexOf("Calendar")).toBe(
      names.indexOf("Online bookings") + 1,
    );
  });
});

describe("Calendar: the week view", () => {
  it("asks for the week in the practice's zone and says which zone that is", async () => {
    open();

    expect(
      await screen.findByRole("heading", {
        name: "30 November to 6 December 2026",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Times in Asia\/Tokyo \(the practice's time zone\)/),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(sdk.getCalendarAppointments).toHaveBeenCalledWith({
        query: {
          from: "2026-11-29T15:00:00.000Z",
          to: "2026-12-06T15:00:00.000Z",
        },
      }),
    );
    expect(screen.getByRole("button", { name: "Week" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getAllByRole("group").filter((group) => group.dataset.date),
    ).toHaveLength(7);
  });

  it("shows every appointment as a block with time, patient, acts and status", async () => {
    open();

    const first = await block(
      /^Appointment, Wednesday 2 December 09:00 to 09:30, Ann Lee, Check-up, Booked$/,
    );
    expect(within(first).getByText("09:00-09:30")).toBeInTheDocument();
    expect(within(first).getByText("Ann Lee")).toBeInTheDocument();
    expect(within(first).getByText("Check-up")).toBeInTheDocument();
    expect(within(first).getByText("Booked")).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Appointment, Wednesday 2 December 09:15 to 09:45, Leila Mansouri, Cleaning, Booked",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Thursday 3 December 10:00 to 10:30, Ann Lee, Check-up, Cancelled/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Monday 30 November 11:00 to 11:30, Ann Lee, Check-up, Completed/,
      }),
    ).toBeInTheDocument();
    expect(patients.getPatientData).toHaveBeenCalledWith({
      query: { medicalHistoryIds: record.medicalHistoryId, limit: 100 },
    });
  });

  it("lays overlapping appointments side by side", async () => {
    open();

    const first = await block(/Ann Lee, Check-up, Booked/);
    const second = screen.getByRole("button", { name: /Leila Mansouri/ });
    expect(first.style.width).toBe("calc(50% - 4px)");
    expect(second.style.width).toBe("calc(50% - 4px)");
    expect(first.style.left).toBe("calc(0% + 2px)");
    expect(second.style.left).toBe("calc(50% + 2px)");
  });

  it("covers the working hours with an hour around, draws them open, and a closed day with its reason", async () => {
    open();
    await block(/Leila Mansouri/);

    const wednesday = screen.getByRole("group", {
      name: "Wednesday 2 December",
    });
    // 08:00 to 18:00: ten hours.
    expect(wednesday.style.height).toBe(`${600 * PX_PER_MINUTE}px`);
    expect(
      [...wednesday.querySelectorAll("[data-open-range]")].map((range) =>
        range.getAttribute("data-open-range"),
      ),
    ).toEqual(["09:00-12:00", "14:00-17:00"]);
    const friday = screen.getByRole("group", {
      name: "Friday 4 December, closed: Training",
    });
    expect(friday.querySelectorAll("[data-open-range]")).toHaveLength(0);
    expect(screen.getByText("Closed: Training")).toBeInTheDocument();
  });

  it("has a legend with every status by name, and hides cancelled appointments with the switch", async () => {
    const user = userEvent.setup();
    open();
    await block(/Cancelled/);

    const legend = screen.getByRole("list", { name: "Legend" });
    for (const label of [
      "Booked",
      "Completed",
      "No-show",
      "Cancelled",
      "Open (your working hours)",
      "Closed",
    ])
      expect(within(legend).getByText(label)).toBeInTheDocument();

    const toggle = screen.getByRole("switch", { name: "Show cancelled" });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(
      screen.queryByRole("button", { name: /Cancelled$/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Leila Mansouri/ }),
    ).toBeInTheDocument();
    await user.click(toggle);
    expect(
      screen.getByRole("button", { name: /Cancelled$/ }),
    ).toBeInTheDocument();
  });
});

describe("Calendar: navigation", () => {
  it("goes to the next and previous week, today, and the day view, in the URL", async () => {
    const user = userEvent.setup();
    const { router } = open();
    await screen.findByRole("heading", {
      name: "30 November to 6 December 2026",
    });

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(searchOf(router)).toEqual({ view: "week", date: "2026-12-09" });
    expect(
      await screen.findByRole("heading", {
        name: "7 December to 13 December 2026",
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Previous" }));
    await user.click(screen.getByRole("button", { name: "Previous" }));
    expect(searchOf(router)).toEqual({ view: "week", date: "2026-11-25" });

    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(searchOf(router)).toEqual({ view: "week", date: "2026-12-01" });

    await user.click(screen.getByRole("button", { name: "Day" }));
    expect(searchOf(router)).toEqual({ view: "day", date: "2026-12-01" });
    expect(
      await screen.findByRole("heading", { name: "Tuesday 1 December 2026" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Day" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await waitFor(() =>
      expect(sdk.getCalendarAppointments).toHaveBeenLastCalledWith({
        query: {
          from: "2026-11-30T15:00:00.000Z",
          to: "2026-12-01T15:00:00.000Z",
        },
      }),
    );

    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(searchOf(router)).toEqual({ view: "day", date: "2026-12-02" });
  });

  it("opens on the view and date of the URL, and on today's week without them", async () => {
    open("/calendar?view=day&date=2026-12-02");
    expect(
      await screen.findByRole("heading", { name: "Wednesday 2 December 2026" }),
    ).toBeInTheDocument();
    expect(await block(/Leila Mansouri/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Monday 30 November/ }),
    ).not.toBeInTheDocument();
  });

  it("falls back to this week for a missing or broken date", async () => {
    open("/calendar?date=2026-02-30");
    expect(
      await screen.findByRole("heading", {
        name: "30 November to 6 December 2026",
      }),
    ).toBeInTheDocument();
  });
});

describe("Calendar: opening an appointment", () => {
  it("shows an online booking's details and leads to Online bookings; Escape closes it", async () => {
    const user = userEvent.setup();
    const { router } = open();
    const booking = await block(/Leila Mansouri/);

    booking.focus();
    await user.keyboard("{Enter}");
    const dialog = screen.getByRole("dialog", { name: "Appointment" });
    expect(
      within(dialog).getByText("Wednesday 2 December 09:15 to 09:45 2026"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("Booked online by the patient"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("First visit")).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("link", { name: "Edit appointment" }),
    ).not.toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(booking).toHaveFocus();

    await user.click(booking);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("link", {
        name: "Open in Online bookings",
      }),
    );
    expect(router.state.location.pathname).toBe("/online-bookings");
  });

  it("leads from an appointment the practice entered to its edit form and the patient record", async () => {
    const user = userEvent.setup();
    const { router } = open();
    await user.click(await block(/Ann Lee, Check-up, Booked/));

    const dialog = screen.getByRole("dialog", { name: "Appointment" });
    expect(
      within(dialog).getByText("Entered by the practice"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: "Patient record" }),
    ).toHaveAttribute("href", `/patients/${record._id}/medical-histories`);
    await user.click(
      within(dialog).getByRole("link", { name: "Edit appointment" }),
    );
    expect(router.state.location.pathname).toBe(
      `/patients/${record._id}/medical-histories/${record.medicalHistoryId}/appointments/edit/${practiceMade._id}`,
    );
  });

  it("offers no edit link to an account that may not change appointments, and no way to create", async () => {
    const user = userEvent.setup();
    open(undefined, reader);
    await user.click(await block(/Ann Lee, Check-up, Booked/));

    expect(
      screen.queryByRole("link", { name: "Edit appointment" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "New appointment" }),
    ).not.toBeInTheDocument();
    // Without READ on AVAILABILITY, the browser's zone is used and said so.
    expect(screen.getByText(/your browser's time zone/)).toBeInTheDocument();
  });
});

describe("Calendar: creating an appointment", () => {
  it("starts at the clicked empty time, rounded to 5 minutes, and lands in the patient's existing form", async () => {
    const user = userEvent.setup();
    const { router } = open();
    await block(/Leila Mansouri/);

    // Wednesday, 10:32 (span starts at 08:00) -> 10:30.
    fireEvent.click(
      screen.getByRole("group", { name: "Wednesday 2 December" }),
      {
        clientY: 152 * PX_PER_MINUTE,
      },
    );
    const dialog = screen.getByRole("dialog", { name: "New appointment" });
    expect(
      within(dialog).getByText("Wednesday 2 December at 10:30"),
    ).toBeInTheDocument();
    const search = within(dialog).getByRole("searchbox", {
      name: /Search the practice's patients by name/,
    });
    expect(search).toHaveFocus();

    await user.type(search, "Ann{Enter}");
    await user.click(
      await within(dialog).findByRole("button", { name: "Choose Ann Lee" }),
    );
    expect(patients.getPatientData).toHaveBeenCalledWith({
      query: { keyword: "Ann", limit: 10 },
    });
    expect(router.state.location.pathname).toBe(
      `/patients/${record._id}/medical-histories/${record.medicalHistoryId}/appointments/add`,
    );
    expect(searchOf(router)).toEqual({ startsAt: "2026-12-02T01:30:00.000Z" });
  });

  it("offers Add patient when no patient is found", async () => {
    const user = userEvent.setup();
    open();
    await user.click(
      await screen.findByRole("button", { name: "New appointment" }),
    );

    const dialog = screen.getByRole("dialog", { name: "New appointment" });
    // The first 5-minute start after now (19:00 in Tokyo, later than the span of the week).
    expect(
      within(dialog).getByText("Tuesday 1 December at 19:05"),
    ).toBeInTheDocument();
    await user.type(within(dialog).getByRole("searchbox"), "Nobody{Enter}");
    expect(
      await within(dialog).findByText(/No patient found/),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("link", { name: "Add patient" }),
    ).toHaveAttribute("href", "/patients/add");
  });

  it("offers nothing for a time in the past", async () => {
    open();
    await block(/Leila Mansouri/);

    fireEvent.click(screen.getByRole("group", { name: "Monday 30 November" }), {
      clientY: 120 * PX_PER_MINUTE,
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the details, not a new appointment, when a block is clicked", async () => {
    const user = userEvent.setup();
    open();
    await user.click(await block(/Leila Mansouri/));
    expect(
      screen.getByRole("dialog", { name: "Appointment" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("dialog", { name: "New appointment" }),
    ).not.toBeInTheDocument();
  });
});
