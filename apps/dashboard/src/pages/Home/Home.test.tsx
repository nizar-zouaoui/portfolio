import type {
  CalendarAppointment,
  IBookingSettings,
  PracticeOnlineAppointment,
} from "@nizar-repo/medical-histories-types";
import {
  APPOINTMENT_SOURCE,
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
} from "@nizar-repo/medical-histories-types/enums";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { makePatient, paged } from "testing/fixtures";
import { renderRoutes } from "testing/render";
import { sdkMock } from "testing/sdkMock";
import { makeClaims } from "testing/token";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Home, { HOME_LINE } from ".";
import { greetingOf } from "./homeText";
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
      ["AVAILABILITY", "READ"],
    ),
  },
});
const noAppointments = makeClaims({
  userId: "u3",
  practiceId: PRACTICE_ID,
  role: { name: "OTHER", accessResources: access(["PATIENTS", "READ_ALL"]) },
});

const ZONE = "Asia/Tokyo";
const settings: IBookingSettings = {
  timezone: ZONE,
  horizonDays: 60,
  minNoticeMinutes: 120,
  cancellationDeadlineHours: 24,
  onlineBookingEnabled: true,
  practiceSuspended: false,
};

const appointment = (over: Partial<CalendarAppointment> = {}): CalendarAppointment => ({
  _id: "65f0000000000000000000a1",
  startsAt: "2026-12-01T00:00:00.000Z", // 09:00 in Tokyo
  endsAt: "2026-12-01T01:00:00.000Z",
  status: APPOINTMENT_STATUS.COMPLETED,
  source: APPOINTMENT_SOURCE.PRACTICE,
  doctorId: "u2",
  medicalHistoryId: "65f00000000000000000aa01",
  acts: [{ id: "a1", name: "Filling" }],
  patientName: null,
  patientNote: null,
  ...over,
});
const done = appointment();
const inProgress = appointment({
  _id: "65f0000000000000000000a2",
  startsAt: "2026-12-01T02:00:00.000Z", // 11:00 to 12:00
  endsAt: "2026-12-01T03:00:00.000Z",
  status: APPOINTMENT_STATUS.BOOKED,
  acts: [{ id: "a2", name: "Teeth whitening" }],
});
const next = appointment({
  _id: "65f0000000000000000000a3",
  startsAt: "2026-12-01T04:00:00.000Z", // 13:00 to 14:00
  endsAt: "2026-12-01T05:00:00.000Z",
  status: APPOINTMENT_STATUS.BOOKED,
});
const online = appointment({
  _id: "65f0000000000000000000a4",
  startsAt: "2026-12-01T06:00:00.000Z", // 15:00 to 15:30
  endsAt: "2026-12-01T06:30:00.000Z",
  status: APPOINTMENT_STATUS.BOOKED,
  source: APPOINTMENT_SOURCE.ONLINE,
  medicalHistoryId: null,
  patientName: "Karim Mansour",
  acts: [{ id: "a3", name: "Check-up and cleaning" }],
});

const record = makePatient({
  _id: "65f0000000000000000000e1",
  fullName: "Leila Trabelsi",
  medicalHistoryId: "65f00000000000000000aa01",
});

const booking = (over: Partial<PracticeOnlineAppointment> = {}): PracticeOnlineAppointment => ({
  _id: "65f0000000000000000000b1",
  startsAt: "2026-12-02T01:00:00.000Z", // Wed 2 Dec, 10:00 in Tokyo
  endsAt: "2026-12-02T01:30:00.000Z",
  status: APPOINTMENT_STATUS.BOOKED,
  source: APPOINTMENT_SOURCE.ONLINE,
  doctorId: "u2",
  reasonActId: "a1",
  acts: [{ id: "a1", name: "Filling", price: 45 }],
  confirmedPrice: 45,
  paymentStatus: PAYMENT_STATUS.PENDING,
  patientSnapshot: {
    fullName: "Nadia Ferchichi",
    birthDate: "1990-04-17",
    phoneNumber: "+216 71 123 456",
    email: "nadia@example.com",
  },
  patientNote: undefined,
  linked: false,
  ...over,
});

const open = (claims = doctor, auth = {}) =>
  renderRoutes([{ path: "/", element: <Home /> }], {
    route: "/",
    auth: {
      claims,
      userData: { email: "amira@example.test", username: "Dr Amira Ben Salah" },
      ...auth,
    },
  });

beforeEach(() => {
  // Now: Tuesday 1 December 2026, 11:20 in Tokyo.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-01T02:20:00.000Z"));
  sdk.getBookingSettings.mockResolvedValue(settings);
  sdk.getCalendarAppointments.mockResolvedValue({
    from: "",
    to: "",
    items: [online, next, done, inProgress],
    truncated: false,
  });
  sdk.getOnlineAppointments.mockResolvedValue(
    paged([booking(), booking({ _id: "b2", medicalHistoryId: "m2", linked: true })]),
  );
  patients.getPatientData.mockResolvedValue(paged([record]));
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("Home, signed out", () => {
  it("says what the workspace is and leads to sign in and to the patient site", () => {
    open(doctor, { isAuthenticated: false, hasClinicAccess: false, claims: null });
    expect(screen.getByRole("heading", { level: 1, name: "Home" })).toBeInTheDocument();
    expect(screen.getByText(HOME_LINE)).toBeInTheDocument();
    const card = screen.getByRole("region", { name: "About this workspace" });
    expect(within(card).getByRole("link", { name: "Sign in to continue" })).toHaveAttribute("href", "/login");
    const links = within(card).getAllByRole("link").map((link) => link.textContent);
    expect(links).toEqual(["Go to the patient site", "Sign in to continue"]);
  });

  it("puts sign in first on a phone", () => {
    asPhone();
    open(doctor, { isAuthenticated: false, hasClinicAccess: false, claims: null });
    const links = screen.getAllByRole("link").map((link) => link.textContent);
    expect(links).toEqual(["Sign in to continue", "Go to the patient site"]);
  });

  it("leads an account that may not read appointments to Patients and Acts", () => {
    open(noAppointments);
    expect(screen.getByRole("link", { name: "Patients" })).toHaveAttribute("href", "/patients");
    expect(screen.getByRole("link", { name: "Acts" })).toHaveAttribute("href", "/acts");
  });
});

describe("Home, today's work", () => {
  it("greets the dentist with today's date", async () => {
    open();
    expect(
      await screen.findByText("Good morning, Dr Amira Ben Salah. Tuesday 1 December 2026."),
    ).toBeInTheDocument();
    expect(greetingOf(13 * 60)).toBe("Good afternoon");
    expect(greetingOf(19 * 60)).toBe("Good evening");
  });

  it("shows the next appointment and the one in progress", async () => {
    open();
    const card = await screen.findByRole("region", { name: "Next appointment" });
    expect(within(card).getByText("13:00")).toBeInTheDocument();
    expect(within(card).getByText("to 14:00")).toBeInTheDocument();
    expect(await within(card).findByText("Leila Trabelsi")).toBeInTheDocument();
    expect(within(card).getByText("Filling · starts in 1 h 40 min")).toBeInTheDocument();
    expect(
      within(card).getByText("11:00 to 12:00: Leila Trabelsi, Teeth whitening"),
    ).toBeInTheDocument();
    expect(
      within(card).getByRole("link", { name: "Open the patient's appointments" }),
    ).toHaveAttribute("href", `/patients/${record._id}/medical-histories`);
  });

  it("lists today's appointments in time order, each opening where it is handled", async () => {
    open();
    const today = await screen.findByRole("region", { name: "Today" });
    expect(await within(today).findByText("4 appointments, in time order")).toBeInTheDocument();
    const list = within(today).getByRole("list", { name: "Today, in time order" });
    await within(list).findAllByText("Leila Trabelsi");
    const links = within(list).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("aria-label"))).toEqual([
      "09:00 to 10:00, Leila Trabelsi, Filling, Completed",
      "11:00 to 12:00, Leila Trabelsi, Teeth whitening, Booked",
      "13:00 to 14:00, Leila Trabelsi, Filling, Booked",
      "15:00 to 15:30, Karim Mansour, Check-up and cleaning, Booked, booked online",
    ]);
    expect(links[3]).toHaveAttribute("href", "/online-bookings");
    expect(links[0]).toHaveAttribute("href", `/patients/${record._id}/medical-histories`);
    expect(within(today).getByRole("link", { name: "Open the calendar" })).toHaveAttribute(
      "href",
      "/calendar",
    );
    expect(sdk.getCalendarAppointments).toHaveBeenCalledWith({
      query: { from: "2026-11-30T15:00:00.000Z", to: "2026-12-01T15:00:00.000Z" },
    });
  });

  it("lists the online bookings waiting to be linked, and quick actions", async () => {
    open();
    const card = await screen.findByRole("region", { name: "Online bookings waiting to be linked" });
    expect(await within(card).findByText("Wed 2 Dec, 10:00")).toBeInTheDocument();
    expect(within(card).getByText("Nadia Ferchichi")).toBeInTheDocument();
    expect(within(card).getByText("1")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Open Online bookings" })).toHaveAttribute(
      "href",
      "/online-bookings",
    );
    const quick = screen.getByRole("region", { name: "Quick actions" });
    expect(within(quick).getByRole("link", { name: "Add patient" })).toHaveAttribute("href", "/patients/add");
    expect(within(quick).getByRole("link", { name: "Calendar" })).toHaveAttribute("href", "/calendar");
    expect(within(quick).getByRole("link", { name: "Acts" })).toHaveAttribute("href", "/acts");
  });

  it("says when there is nothing today and nothing waiting", async () => {
    sdk.getCalendarAppointments.mockResolvedValue({ from: "", to: "", items: [], truncated: false });
    sdk.getOnlineAppointments.mockResolvedValue(paged([]));
    open();
    expect(await screen.findByText("No appointments today.")).toBeInTheDocument();
    expect(
      await screen.findByText("No online booking is waiting to be linked."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Next appointment" })).not.toBeInTheDocument();
  });

  it("says when today's appointments could not be loaded, and tries again", async () => {
    const user = userEvent.setup();
    sdk.getCalendarAppointments.mockRejectedValueOnce(new Error("offline"));
    open();
    const today = await screen.findByRole("region", { name: "Today" });
    expect(await within(today).findByRole("alert")).toHaveTextContent(
      "Today's appointments could not be loaded.",
    );
    await user.click(within(today).getByRole("button", { name: "Try again" }));
    expect(await within(today).findByText("4 appointments, in time order")).toBeInTheDocument();
  });
});
