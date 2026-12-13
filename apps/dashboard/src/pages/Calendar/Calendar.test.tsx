import type {
  CalendarAppointment,
  IBookingSettings,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { screen, waitFor, within } from "@testing-library/react";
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
import { asPhone } from "../Acts/asPhone";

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

const dayGroup = (name: string) => screen.getByRole("group", { name });
const style = (element: HTMLElement, property: string) =>
  element.style.getPropertyValue(property);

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
        level: 2,
        name: "Mon 30 Nov to Sun 6 Dec",
      }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Times in Asia/Tokyo (the practice's time zone)"),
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
      screen.getAllByRole("group", { name: /^\w+day \d+ (November|December)/ }),
    ).toHaveLength(7);
    expect(
      screen.getByRole("group", { name: "Tuesday 1 December (today)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Week of Mon 30 Nov to Sun 6 Dec" }),
    ).toBeInTheDocument();
  });

  it("shows every appointment as a block named with its time, patient, acts and status", async () => {
    open();

    const first = await block(
      /^Wed 2 Dec, 09:00 to 09:30, Ann Lee, Check-up, Booked$/,
    );
    expect(first).toHaveAttribute(
      "title",
      "Wed 2 Dec, 09:00 to 09:30, Ann Lee, Check-up, Booked",
    );
    expect(first).toHaveAttribute("aria-haspopup", "dialog");
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(within(first).getByText("09:00")).toBeInTheDocument();
    expect(within(first).getByText("Ann Lee")).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Wed 2 Dec, 09:15 to 09:45, Leila Mansouri, Cleaning, Booked, booked online",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Thu 3 Dec, 10:00 to 10:30, Ann Lee, Check-up, Cancelled/,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: /Mon 30 Nov, 11:00 to 11:30, Ann Lee, Check-up, Completed/,
      }),
    ).toBeInTheDocument();
    expect(patients.getPatientData).toHaveBeenCalledWith({
      query: { medicalHistoryIds: record.medicalHistoryId, limit: 100 },
    });
  });

  it("lays overlapping appointments side by side", async () => {
    open();

    const first = await block(/Ann Lee, Check-up, Booked$/);
    const second = screen.getByRole("button", { name: /Leila Mansouri/ });
    expect(style(first, "--dn-cal-lane")).toBe("0");
    expect(style(second, "--dn-cal-lane")).toBe("1");
    expect(style(first, "--dn-cal-lanes")).toBe("2");
    expect(style(second, "--dn-cal-lanes")).toBe("2");
    // 09:15 is a half hour and a half after 08:00.
    expect(style(second, "--dn-cal-start")).toBe("2.5");
  });

  it("covers the working hours with an hour around, draws the rest closed, and a closed day with its reason", async () => {
    open();
    await block(/Leila Mansouri/);

    const grid = document.querySelector<HTMLElement>(".dn-calendar__grid");
    // 08:00 to 18:00: ten hours.
    expect(grid && style(grid, "--dn-cal-hours")).toBe("10");
    const wednesday = dayGroup("Wednesday 2 December");
    expect(
      [...wednesday.querySelectorAll<HTMLElement>(".dn-calendar__closed")].map(
        (closed) =>
          `${style(closed, "--dn-cal-start")}+${style(closed, "--dn-cal-length")}`,
      ),
    ).toEqual(["0+2", "8+4", "18+2"]);
    const friday = dayGroup("Friday 4 December");
    expect(within(friday).getByText("Closed: Training")).toBeInTheDocument();
    expect(within(dayGroup("Sunday 6 December")).getByText("Closed")).toBeInTheDocument();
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
      "Booked online",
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

  it("draws the now line on today only", async () => {
    open();
    await block(/Leila Mansouri/);
    // Now is 19:00, after the grid's last hour: no line and no pill.
    expect(document.querySelector(".dn-calendar__now")).toBeNull();
  });
});

describe("Calendar: the states of the whole", () => {
  it("says it is loading, with skeleton blocks", async () => {
    sdk.getCalendarAppointments.mockReturnValue(new Promise(() => {}));
    open();
    expect(
      await screen.findByText("Loading the appointments..."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Loading the appointments" }),
    ).toBeInTheDocument();
    expect(document.querySelectorAll(".dn-calendar__bone").length).toBeGreaterThan(0);
  });

  it("says the appointments could not be loaded, and tries again", async () => {
    const user = userEvent.setup();
    sdk.getCalendarAppointments.mockRejectedValueOnce(new Error("offline"));
    open();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The appointments could not be loaded.",
    );
    expect(screen.queryByText("No appointments this week.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await block(/Leila Mansouri/)).toBeInTheDocument();
  });

  it("says when the week has no appointments, and the free times still work", async () => {
    sdk.getCalendarAppointments.mockResolvedValue({
      from: "",
      to: "",
      items: [],
      truncated: false,
    });
    open();
    expect(
      await screen.findByText("No appointments this week."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "New appointment, Wednesday 2 December at 10:30",
      }),
    ).toBeInTheDocument();
  });

  it("says when the calendar shows only the first appointments", async () => {
    sdk.getCalendarAppointments.mockResolvedValue({
      from: "",
      to: "",
      items: [practiceMade],
      truncated: true,
    });
    open();
    expect(
      await screen.findByText(
        "There are more appointments than the calendar can show at once; only the first ones are shown.",
      ),
    ).toBeInTheDocument();
  });
});

describe("Calendar: navigation", () => {
  it("goes to the next and previous week, today, and the day view, in the URL", async () => {
    const user = userEvent.setup();
    const { router } = open();
    await screen.findByRole("heading", { name: "Mon 30 Nov to Sun 6 Dec" });

    await user.click(screen.getByRole("button", { name: "Next week" }));
    expect(searchOf(router)).toEqual({ view: "week", date: "2026-12-09" });
    expect(
      await screen.findByRole("heading", { name: "Mon 7 Dec to Sun 13 Dec" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Previous week" }));
    await user.click(screen.getByRole("button", { name: "Previous week" }));
    expect(searchOf(router)).toEqual({ view: "week", date: "2026-11-25" });

    await user.click(screen.getByRole("button", { name: "Today" }));
    expect(searchOf(router)).toEqual({ view: "week", date: "2026-12-01" });

    await user.click(screen.getByRole("button", { name: "Day" }));
    expect(searchOf(router)).toEqual({ view: "day", date: "2026-12-01" });
    expect(
      await screen.findByRole("heading", { name: "Tuesday 1 December" }),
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

    await user.click(screen.getByRole("button", { name: "Next day" }));
    expect(searchOf(router)).toEqual({ view: "day", date: "2026-12-02" });
  });

  it("opens on the view and date of the URL, with wide blocks that show the status", async () => {
    open("/calendar?view=day&date=2026-12-02");
    expect(
      await screen.findByRole("heading", { name: "Wednesday 2 December" }),
    ).toBeInTheDocument();
    const booking = await block(/Leila Mansouri/);
    expect(booking).toHaveClass("dn-calendar__event--wide");
    expect(within(booking).getByText("Booked")).toBeInTheDocument();
    expect(within(booking).getByText("Cleaning")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Mon 30 Nov/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Wednesday 2 December" }),
    ).toBeInTheDocument();
  });

  it("falls back to this week for a missing or broken date", async () => {
    open("/calendar?date=2026-02-30");
    expect(
      await screen.findByRole("heading", { name: "Mon 30 Nov to Sun 6 Dec" }),
    ).toBeInTheDocument();
  });

  it("moves between blocks and free times with the arrow keys, one stop for Tab", async () => {
    const user = userEvent.setup();
    const { router } = open();
    const first = await block(/Ann Lee, Check-up, Booked$/);

    const wednesday = dayGroup("Wednesday 2 December");
    const tabbable = [...document.querySelectorAll(".dn-calendar__body button")].filter(
      (button) => button.getAttribute("tabindex") === "0",
    );
    expect(tabbable).toHaveLength(1);

    first.focus();
    await user.keyboard("{ArrowDown}");
    expect(
      screen.getByRole("button", { name: /Leila Mansouri/ }),
    ).toHaveFocus();
    await user.keyboard("{Home}");
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "New appointment, Wednesday 2 December at 08:00",
    );
    await user.keyboard("{End}");
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "New appointment, Wednesday 2 December at 17:30",
    );
    expect(wednesday).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "New appointment, Thursday 3 December at 17:30",
    );
    await user.keyboard("{PageDown}");
    expect(searchOf(router)).toEqual({ view: "week", date: "2026-12-09" });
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
    expect(booking).toHaveAttribute("aria-expanded", "true");
    expect(booking).toHaveClass("is-selected");
    expect(
      within(dialog).getByText("Wed 2 Dec 2026, 09:15 to 09:45"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("Booked online by the patient"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("First visit")).toBeInTheDocument();
    expect(within(dialog).getByText("Times in Asia/Tokyo.")).toBeInTheDocument();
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
    await user.click(await block(/Ann Lee, Check-up, Booked$/));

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
    await user.click(await block(/Ann Lee, Check-up, Booked$/));

    expect(
      screen.queryByRole("link", { name: "Edit appointment" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "New appointment" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^New appointment, / }),
    ).not.toBeInTheDocument();
    // Without READ on AVAILABILITY, the browser's zone is used and said so.
    expect(screen.getByText(/your browser's time zone/)).toBeInTheDocument();
    expect(
      screen.getByText("Working hours are not shown: your account cannot read them."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Working hours" })).toHaveAttribute(
      "href",
      "/working-hours",
    );
  });
});

describe("Calendar: creating an appointment", () => {
  it("starts at the chosen free time and lands in the patient's existing form", async () => {
    const user = userEvent.setup();
    const { router } = open();
    await block(/Leila Mansouri/);

    await user.click(
      screen.getByRole("button", {
        name: "New appointment, Wednesday 2 December at 10:30",
      }),
    );
    const dialog = screen.getByRole("dialog", { name: "New appointment" });
    expect(
      within(dialog).getByText("Starts on Wed 2 Dec 2026 at 10:30 (Asia/Tokyo)."),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByText("This time is outside your working hours."),
    ).not.toBeInTheDocument();
    const search = within(dialog).getByRole("searchbox", {
      name: "Search the practice's patients by name",
    });
    expect(search).toHaveFocus();

    await user.type(search, "Ann{Enter}");
    const found = await within(dialog).findByRole("list", { name: "Patients found" });
    expect(within(found).getByText("Born 1 May 1990 · 20123456")).toBeInTheDocument();
    await user.click(within(found).getByRole("button", { name: "Choose Ann Lee" }));
    expect(patients.getPatientData).toHaveBeenCalledWith({
      query: { keyword: "Ann", limit: 10 },
    });
    expect(router.state.location.pathname).toBe(
      `/patients/${record._id}/medical-histories/${record.medicalHistoryId}/appointments/add`,
    );
    expect(searchOf(router)).toEqual({ startsAt: "2026-12-02T01:30:00.000Z" });
  });

  it("warns when the time is outside the working hours, and goes on", async () => {
    const user = userEvent.setup();
    open();
    await block(/Leila Mansouri/);

    await user.click(
      screen.getByRole("button", {
        name: "New appointment, Friday 4 December at 10:00",
      }),
    );
    const dialog = screen.getByRole("dialog", { name: "New appointment" });
    expect(
      within(dialog).getByText("This time is outside your working hours."),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("searchbox", {
        name: "Search the practice's patients by name",
      }),
    ).toBeInTheDocument();
  });

  it("offers Add patient, keeping the start, when no patient is found", async () => {
    const user = userEvent.setup();
    open();
    await user.click(
      await screen.findByRole("button", { name: "New appointment" }),
    );

    const dialog = screen.getByRole("dialog", { name: "New appointment" });
    // The first 5-minute start after now (19:00 in Tokyo, later than the span of the week).
    expect(
      within(dialog).getByText("Starts on Tue 1 Dec 2026 at 19:05 (Asia/Tokyo)."),
    ).toBeInTheDocument();
    await user.type(within(dialog).getByRole("searchbox"), "Nobody{Enter}");
    expect(
      await within(dialog).findByText("No patient found."),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        "The start time is kept: after you save the patient, the appointment form opens for Tue 1 Dec 2026 at 19:05.",
      ),
    ).toBeInTheDocument();
    const add = within(dialog).getByRole("link", { name: "Add patient" });
    expect(
      new URL(add.getAttribute("href") ?? "", "https://x.test").searchParams.get("startsAt"),
    ).toBe("2026-12-01T10:05:00.000Z");
    expect(add.getAttribute("href")).toMatch(/^\/patients\/add\?startsAt=/);
  });

  it("says when the patients could not be searched", async () => {
    const user = userEvent.setup();
    open();
    await user.click(
      await screen.findByRole("button", { name: "New appointment" }),
    );
    patients.getPatientData.mockRejectedValueOnce(new Error("offline"));
    const dialog = screen.getByRole("dialog", { name: "New appointment" });
    await user.type(within(dialog).getByRole("searchbox"), "Ann{Enter}");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "The patients could not be searched.",
    );
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("offers no free time in the past", async () => {
    open();
    await block(/Leila Mansouri/);

    expect(
      within(dayGroup("Monday 30 November")).queryAllByRole("button", {
        name: /^New appointment, /,
      }),
    ).toHaveLength(0);
    // Today, 19:00: the grid ends at 18:00, so nothing is left.
    expect(
      within(dayGroup("Tuesday 1 December (today)")).queryAllByRole("button", {
        name: /^New appointment, /,
      }),
    ).toHaveLength(0);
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

describe("Calendar: on a phone", () => {
  it("shows the week as a strip of days over the picked day's list, in time order", async () => {
    asPhone();
    const user = userEvent.setup();
    const { router } = open();

    const strip = await screen.findByRole("list", { name: "Days of the week" });
    const wednesday = await within(strip).findByRole("button", {
      name: "Wednesday 2 December, 2 appointments",
    });
    expect(
      within(strip).getByRole("button", {
        name: "Tuesday 1 December, today, closed",
      }),
    ).toHaveAttribute("aria-current", "date");
    expect(
      within(strip).getByRole("button", { name: "Friday 4 December, closed" }),
    ).toBeInTheDocument();

    await user.click(wednesday);
    expect(searchOf(router)).toEqual({ view: "week", date: "2026-12-02" });
    expect(
      await screen.findByRole("heading", { name: "Wednesday 2 December" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("2 appointments · open 09:00 to 12:00 and 14:00 to 17:00"),
    ).toBeInTheDocument();
    const list = screen.getByRole("list", {
      name: "Wednesday 2 December, in time order",
    });
    const rows = within(list).getAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Ann Lee");
    expect(
      within(list).getByRole("button", {
        name: "New appointment, Wednesday 2 December at 09:45, free until 12:00",
      }),
    ).toHaveTextContent("2 h 15 min");
    expect(within(list).getByText("Closed")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Legend" })).not.toBeInTheDocument();
    expect(
      screen.getByText("Tap a free time to start a new appointment there."),
    ).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Show cancelled" })).toBeInTheDocument();
  });
});
